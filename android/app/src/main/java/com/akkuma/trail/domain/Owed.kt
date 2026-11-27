package com.akkuma.trail.domain

/** One person in the "money to collect" list. */
data class OwedLine(val personId: Long, val name: String, val detail: String, val amount: Long)

/** A section of the list: loans, or one collection. */
data class OwedGroup(val title: String, val lines: List<OwedLine>) {
    val total: Long get() = lines.sumOf { it.amount }
}

data class OwedReport(
    val profile: Profile,
    val issued: Long,
    val groups: List<OwedGroup>,
    /** "1 USD = 300.50 LKR" for each foreign currency a loan was made in. */
    val rates: List<String>,
) {
    val total: Long get() = groups.sumOf { it.total }
    val currency: String get() = profile.homeCurrency
    val people: Int get() = groups.flatMap { it.lines }.map { it.personId }.distinct().size
}

/**
 * Everyone who has to give the profile owner money, grouped by what it is for: one "Loans"
 * section (what each person owes, converted to the main currency with [toHome]) and one
 * section per open collection (each member's share still to pay). Biggest amounts first.
 */
fun owedReport(
    profile: Profile,
    people: Map<Long, String>,
    entries: List<Entry>,
    pools: List<PoolSummary>,
    toHome: (Long, String) -> Long?,
    rateToHome: (String) -> Double?,
    now: Long,
): OwedReport {
    val balances = personBalances(entries)
    val loans = balances.mapNotNull { (personId, byCurrency) ->
        val total = byCurrency.entries.sumOf { (c, a) -> toHome(a, c) ?: 0L }
        if (total <= 0) return@mapNotNull null
        val since = outstandingSince(entries.filter { it.personId == personId }).firstOrNull()?.date
        OwedLine(personId, people[personId] ?: "Unknown", since?.let { "Since ${formatDate(it)}" }.orEmpty(), total)
    }.sortedByDescending { it.amount }
    val rates = balances.filterKeys { id -> loans.any { it.personId == id } }.values.flatMap { it.keys }.distinct()
        .filter { it != profile.homeCurrency }.sorted()
        .mapNotNull { c -> rateToHome(c)?.let { "1 $c = ${formatRate(it)} ${profile.homeCurrency}" } }

    val groups = mutableListOf<OwedGroup>()
    if (loans.isNotEmpty()) groups += OwedGroup("Loans", loans)
    // A finished collection: who still has to pay their part of what was spent.
    pools.filter { it.pool.closed }.forEach { s ->
        val plan = settle(s, SplitMode.of(s.pool.split), s.pool.includeMe)
        val owing = plan.toPay.map { l ->
            OwedLine(l.personId!!, people[l.personId] ?: "Unknown", "Settle-up: fair part ${formatAmount(l.fair)}, paid ${formatAmount(l.paid)}", -l.net)
        }.sortedByDescending { it.amount }
        if (owing.isNotEmpty()) groups += OwedGroup("${s.pool.name} (settle-up)", owing)
    }
    pools.filter { !it.pool.closed }.forEach { s ->
        val waiting = s.waiting.filter { it.left > 0 }.map { m ->
            OwedLine(m.personId, people[m.personId] ?: "Unknown", "Paid ${formatAmount(m.paid)} of ${formatAmount(m.share)}", m.left)
        }.sortedByDescending { it.amount }
        if (waiting.isNotEmpty()) groups += OwedGroup(s.pool.name, waiting)
    }
    return OwedReport(profile, now, groups, rates)
}
