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
    val paidBy = mine.filter { it.type == EntryType.COLLECTED && it.personId != null }
        .groupBy { it.personId!! }.mapValues { (_, l) -> l.sumOf { it.homeAmount } }
    val listed = members.filter { it.poolId == pool.id }.sortedBy { it.id }
    val statuses = listed.map { MemberStatus(it.personId, it.share, paidBy[it.personId] ?: 0L) } +
        (paidBy.keys - listed.map { it.personId }.toSet()).map { MemberStatus(it, 0L, paidBy.getValue(it)) }
    return PoolSummary(
        pool = pool,
        members = statuses,
        collected = mine.filter { it.type == EntryType.COLLECTED }.sumOf { it.homeAmount },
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
