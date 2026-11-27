package com.akkuma.trail.domain

/** Where one member stands in a collection, in the main currency. */
data class MemberStatus(val personId: Long, val share: Long, val paid: Long) {
    val left: Long get() = (share - paid).coerceAtLeast(0)
    val extra: Long get() = (paid - share).coerceAtLeast(0)
    val done: Boolean get() = paid >= share
}

data class PoolSummary(
    val pool: Pool,
    /** Members first in the order they were added, then anyone who paid without being a member. */
    val members: List<MemberStatus>,
    val collected: Long,
    val spent: Long,
) {
    val target: Long get() = members.sumOf { it.share }
    val inHand: Long get() = collected - spent
    val paidCount: Int get() = members.count { it.done && it.share > 0 }
    val waiting: List<MemberStatus> get() = members.filter { !it.done }
}

/**
 * A collection's totals from its entries: payments in (COLLECTED, by person) and expenses paid
 * from it. Amounts use each entry's saved main-currency value; deleted entries are left out.
 */
fun poolSummary(pool: Pool, members: List<PoolMember>, entries: List<Entry>): PoolSummary {
    val mine = entries.filter { it.deletedAt == null && it.poolId == pool.id }
    // What someone has put in, less anything handed back to them.
    fun Entry.signedIn() = if (type == EntryType.REFUNDED) -homeAmount else homeAmount
    val moneyIn = mine.filter { it.type == EntryType.COLLECTED || it.type == EntryType.REFUNDED }
    val paidBy = moneyIn.filter { it.personId != null }
        .groupBy { it.personId!! }.mapValues { (_, l) -> l.sumOf { it.signedIn() } }
    val listed = members.filter { it.poolId == pool.id }.sortedBy { it.id }
    val statuses = listed.map { MemberStatus(it.personId, it.share, paidBy[it.personId] ?: 0L) } +
        (paidBy.keys - listed.map { it.personId }.toSet()).map { MemberStatus(it, 0L, paidBy.getValue(it)) }
    return PoolSummary(
        pool = pool,
        members = statuses,
        collected = moneyIn.sumOf { it.signedIn() },
        spent = mine.filter { it.type == EntryType.EXPENSE }.sumOf { it.homeAmount },
    )
}

/** A message to one member about what is left to pay. */
fun poolReminder(summary: PoolSummary, status: MemberStatus, personName: String, currency: String): String {
    val first = personName.trim().substringBefore(' ')
    val name = summary.pool.name
    return if (status.paid == 0L) {
        "Hi $first! For $name, everyone's share is $currency ${formatAmount(status.share)}. " +
            "Could you send yours when you get a chance? Thanks!"
    } else {
        "Hi $first! Thanks for the $currency ${formatAmount(status.paid)} for $name. " +
            "$currency ${formatAmount(status.left)} more to go for your share of ${formatAmount(status.share)}. Thanks!"
    }
}

/** An update for the whole group: how much is in, who has paid, who is still to pay. */
fun poolUpdate(summary: PoolSummary, names: Map<Long, String>, currency: String): String = buildString {
    fun who(id: Long) = names[id] ?: "Someone"
    appendLine("${summary.pool.name}: $currency ${formatAmount(summary.collected)} collected of ${formatAmount(summary.target)}")
    val paid = summary.members.filter { it.done && it.paid > 0 }
    val waiting = summary.waiting
    if (paid.isNotEmpty()) appendLine("Paid: " + paid.joinToString(", ") { who(it.personId) })
    if (waiting.isNotEmpty()) appendLine("Still to pay: " + waiting.joinToString(", ") { "${who(it.personId)} (${formatAmount(it.left)})" })
    if (summary.spent > 0) appendLine("Spent so far: $currency ${formatAmount(summary.spent)}, left: ${formatAmount(summary.inHand)}")
}.trimEnd()


enum class SplitMode(val label: String, val explain: String) {
    EQUAL("Split equally", "What was spent is shared equally between everyone."),
    BY_SHARE("By each share", "What was spent is shared in proportion to what each person was asked to pay.");

    companion object {
        fun of(name: String): SplitMode = entries.find { it.name == name } ?: EQUAL
    }
}

/**
 * One person's result when a collection is settled. [personId] is null for the organiser.
 * [net] above zero is money they get back; below zero is what they still have to pay.
 */
data class SettleLine(val personId: Long?, val paid: Long, val fair: Long) {
    val net: Long get() = paid - fair
}

data class SettlementPlan(
    val summary: PoolSummary,
    val mode: SplitMode,
    val includeMe: Boolean,
    val lines: List<SettleLine>,
) {
    val spent: Long get() = summary.spent
    val collected: Long get() = summary.collected
    /** Positive: money left over in your hands. Negative: you paid more than was collected. */
    val leftover: Long get() = collected - spent
    val refunds: List<SettleLine> get() = lines.filter { it.personId != null && it.net > 0 }
    val toPay: List<SettleLine> get() = lines.filter { it.personId != null && it.net < 0 }
    val settled: Boolean get() = lines.all { it.personId == null || it.net == 0L }
}

/**
 * Splits [total] by [weights] into whole minor units that add up exactly to [total]: each
 * part rounded down, then the leftover units given to the largest remainders (earliest first
 * on a tie). All-zero weights split equally.
 */
fun splitExact(total: Long, weights: List<Long>): List<Long> {
    if (weights.isEmpty()) return emptyList()
    val w = if (weights.all { it <= 0 }) weights.map { 1L } else weights.map { it.coerceAtLeast(0) }
    val sum = w.sum().toBigInteger()
    val exact = w.map { it.toBigInteger() * total.toBigInteger() }
    val base = exact.map { it.divide(sum).toLong() }
    var left = total - base.sum()
    val order = exact.indices.sortedWith(compareByDescending<Int> { exact[it].mod(sum) }.thenBy { it })
    val out = base.toMutableList()
    for (i in order) {
        if (left <= 0) break
        out[i] += 1
        left -= 1
    }
    return out
}

/**
 * Settling a collection: everything spent from it is shared by [mode] between its members (and
 * the organiser too when [includeMe]); each person's result is what they put in less their
 * fair part. Without the organiser, the results add up to what is left in their hands, so
 * refunds use exactly the leftover. With the organiser, what they paid in is whatever was spent
 * beyond what was collected, and everyone's results add up to zero.
 */
fun settle(summary: PoolSummary, mode: SplitMode, includeMe: Boolean): SettlementPlan {
    val people = summary.members
    val weights = people.map { if (mode == SplitMode.BY_SHARE) it.share else 1L } +
        if (includeMe) listOf(if (mode == SplitMode.BY_SHARE) summary.pool.share else 1L) else emptyList()
    val fair = splitExact(summary.spent, weights)
    val lines = people.mapIndexed { i, m -> SettleLine(m.personId, m.paid, fair[i]) } +
        if (includeMe) listOf(SettleLine(null, summary.spent - summary.collected, fair.last())) else emptyList()
    return SettlementPlan(summary, mode, includeMe, lines)
}

/** A message for the group with the outcome: totals, how it was split, and who gets or pays what. */
fun settlementMessage(plan: SettlementPlan, names: Map<Long, String>, currency: String): String = buildString {
    fun who(id: Long?) = if (id == null) "me" else names[id] ?: "Someone"
    val s = plan.summary
    val count = plan.lines.size
    appendLine("${s.pool.name} — final summary")
    appendLine("Collected $currency ${formatAmount(plan.collected)}, spent ${formatAmount(plan.spent)}.")
    when {
        plan.leftover > 0 -> appendLine("Left over: ${formatAmount(plan.leftover)}.")
        plan.leftover < 0 -> appendLine("Short by ${formatAmount(-plan.leftover)}.")
    }
    val each = plan.lines.map { it.fair }.distinct()
    appendLine(
        if (plan.mode == SplitMode.EQUAL && each.size <= 2) "Split equally between $count: about $currency ${formatAmount(plan.lines.first().fair)} each."
        else "Split by each person's share between $count.",
    )
    if (plan.refunds.isNotEmpty()) appendLine("Getting money back: " + plan.refunds.joinToString(", ") { "${who(it.personId)} ${formatAmount(it.net)}" })
    if (plan.toPay.isNotEmpty()) appendLine("Still to pay: " + plan.toPay.joinToString(", ") { "${who(it.personId)} ${formatAmount(-it.net)}" })
    if (plan.settled) appendLine("Everyone is square.")
}.trimEnd()
