package com.akkuma.trail.ui

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.ui.Alignment
import android.app.Activity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import androidx.compose.ui.text.font.FontWeight
import com.akkuma.trail.data.Prefs
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.BarChart
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.Home
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import androidx.compose.ui.unit.dp
import com.akkuma.trail.domain.EntryFilter

private data class Tab(val route: String, val label: String, val icon: ImageVector)

private val TABS = listOf(
    Tab("home", "Home", Icons.Filled.Home),
    Tab("history", "History", Icons.AutoMirrored.Filled.ReceiptLong),
    Tab("people", "People", Icons.Filled.Group),
    Tab("reports", "Reports", Icons.Filled.BarChart),
)

/** What screens can ask for, so they never touch the nav controller themselves. */
class Nav(private val controller: NavHostController, private val vm: MainViewModel) {
    fun back() { controller.popBackStack() }
    fun go(route: String) = controller.navigate(route) { launchSingleTop = true }

    fun tab(route: String) = controller.navigate(route) {
        popUpTo(controller.graph.findStartDestination().id) { saveState = true }
        launchSingleTop = true
        restoreState = true
    }

    /** Drill-down: open History showing exactly the entries behind a number. */
    fun history(filter: EntryFilter) {
        vm.filter.value = filter
        tab("history")
    }

    fun newEntry(prefill: Prefill = Prefill()) {
        vm.prefill = prefill
        go("form/0")
    }
}

@Composable
fun TrailApp(vm: MainViewModel = viewModel()) {
    val state by vm.state.collectAsStateWithLifecycle()
    val mode by vm.themeMode.collectAsStateWithLifecycle()
    val dark = when (mode) {
        "light" -> false
        "system" -> isSystemInDarkTheme()
        else -> true
    }
    // The app picks its own look, so the status and navigation bar icons have to follow it too.
    val view = LocalView.current
    SideEffect {
        (view.context as? Activity)?.window?.let { window ->
            val bars = WindowCompat.getInsetsController(window, view)
            bars.isAppearanceLightStatusBars = !dark
            bars.isAppearanceLightNavigationBars = !dark
        }
    }
    CompositionLocalProvider(LocalImages provides vm.images) { TrailTheme(state.profile?.color ?: 0, dark) {
        when {
            !state.loaded -> Unit
            state.profile == null -> FirstRunScreen(state, vm)
            else -> TrailMain(state, vm)
        }
    } }
}

@Composable
private fun TrailMain(state: UiState, vm: MainViewModel) {
    val controller = rememberNavController()
    val nav = remember(controller) { Nav(controller, vm) }
    val route = controller.currentBackStackEntryAsState().value?.destination?.route
    val onTab = TABS.any { it.route == route }

    val snackbar = remember { SnackbarHostState() }
    val message by vm.message.collectAsStateWithLifecycle()
    LaunchedEffect(message) {
        message?.let {
            vm.message.value = null
            snackbar.showSnackbar(it)
        }
    }

    Scaffold(
        containerColor = Color.Transparent,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { SnackbarHost(snackbar) },
        bottomBar = {
            if (onTab) NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer.copy(alpha = if (isDark()) 0.72f else 0.8f)) {
                TABS.forEach { tab ->
                    NavigationBarItem(
                        selected = route == tab.route,
                        onClick = { nav.tab(tab.route) },
                        icon = { Icon(tab.icon, null) },
                        label = { Text(tab.label) },
                    )
                }
            }
        },
        floatingActionButton = {
            if (onTab) FloatingActionButton(
                onClick = { nav.newEntry() },
                containerColor = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary,
            ) { Icon(Icons.Filled.Add, "Add entry") }
        },
    ) { padding ->
        NavHost(controller, startDestination = "home", modifier = Modifier.padding(padding).consumeWindowInsets(padding)) {
            composable("home") { HomeScreen(state, vm, nav) }
            composable("history") { HistoryScreen(state, vm, nav) }
            composable("people") { PeopleScreen(state, vm, nav) }
            composable("reports") { ReportsScreen(state, nav) }
            composable("form/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                EntryFormScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("entry/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                EntryDetailScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("person/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                PersonScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("settings") { SettingsScreen(state, vm, nav) }
            composable("categories") { CategoriesScreen(state, vm, nav) }
            composable("trash") { TrashScreen(state, nav) }
            composable("converter") { ConverterScreen(state, vm, nav) }
            composable("profiles") { ProfilesScreen(state, vm, nav) }
            composable("pools") { PoolsScreen(state, vm, nav) }
            composable("owed") { OwedScreen(state, vm, nav) }
            composable("accounts") { AccountsScreen(state, vm, nav) }
            composable("account/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                AccountScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("settle/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                SettleScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("pool/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                PoolScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("profile/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                ProfileEditScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
            composable("request/{id}", listOf(navArgument("id") { type = NavType.LongType })) {
                RequestScreen(state, vm, nav, it.arguments!!.getLong("id"))
            }
        }
    }

}

/** Shown until a profile exists: the first ledger needs a name and a main currency. */
@Composable
private fun FirstRunScreen(state: UiState, vm: MainViewModel) {
    var name by remember { mutableStateOf("Personal") }
    var code by remember { mutableStateOf(Prefs.defaultCurrency()) }
    var picking by remember { mutableStateOf(false) }
    Scaffold(containerColor = Color.Transparent) { padding ->
        Column(
            Modifier.fillMaxSize().padding(padding).padding(24.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp, Alignment.CenterVertically),
        ) {
            Text("Welcome to Trail", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.SemiBold)
            Text(
                "Set up your first profile. A profile is a separate ledger, so you can keep personal " +
                    "and business money apart. You can add more later.",
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            OutlinedTextField(
                name, { name = it.take(30) }, label = { Text("Profile name") }, singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            TapField("Main currency", code) { picking = true }
            Text(
                "Balances and reports are shown in the main currency. You can still enter amounts in any other currency.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Button(
                enabled = name.isNotBlank(),
                onClick = { vm.addProfile(name, code, 0) },
                modifier = Modifier.fillMaxWidth().height(52.dp),
            ) { Text("Continue") }
        }
    }
    if (picking) CurrencyDialog(state, { code = it }, { picking = false })
}
