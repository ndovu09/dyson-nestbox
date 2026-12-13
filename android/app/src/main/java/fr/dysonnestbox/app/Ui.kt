// The app's own screens: set-up, the list of schools, the school-branded bar above the Dyson-Nestbox, and dialogs.
// SPDX-FileCopyrightText: 2026 The Dyson-Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
package fr.dysonnestbox.app

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.MoreVert
import androidx.compose.material.icons.filled.QrCodeScanner
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import coil.compose.AsyncImage

internal val Cream = Color(0xFFFFF4DE)
internal val Wood = Color(0xFF7E4828)
internal val WoodDark = Color(0xFF5C3219)
internal val Ink = Color(0xFF3B2414)

internal fun hex(s: String?, fallback: Color): Color =
    s?.let { runCatching { Color(android.graphics.Color.parseColor(it)) }.getOrNull() } ?: fallback

@Composable
fun NestboxRoot(a: MainActivity) {
    val s = a.school
    val primary = hex(s?.primary, Wood)
    MaterialTheme(colorScheme = lightColorScheme(primary = primary, onPrimary = Color.White, background = Cream, surface = Color.White, onBackground = Ink)) {
        Surface(color = Cream, modifier = Modifier.fillMaxSize()) {
            when (a.screen) {
                Screen.Setup -> SetupScreen(a)
                Screen.Schools -> SchoolsScreen(a)
                Screen.Web -> WebScreen(a)
            }
            if (a.showCapture) CaptureScreen(a)
            a.fullscreenView?.let { v -> Fullscreen(a, v) }
            a.confirm?.let { (school, target) -> ConfirmDialog(a, school, target) }
            if (a.showAbout) AboutDialog(a)
        }
    }
}

/** The Dyson-Nestbox hen logo – always shown, so families know which app this is. */
@Composable
fun NestboxLogo(size: Int) = Image(
    painter = painterResource(R.drawable.nestbox_logo),
    contentDescription = stringResource(R.string.nestbox_logo_desc),
    modifier = Modifier.size(size.dp),
)

/** The school's logo, or the Dyson-Nestbox logo if the school has not uploaded one. */
@Composable
fun SchoolLogo(school: School, size: Int) {
    val shape = RoundedCornerShape((size / 5).dp)
    Box(Modifier.size(size.dp).clip(shape).background(Color.White), contentAlignment = Alignment.Center) {
        if (school.logoUrl != null) AsyncImage(
            model = school.logoUrl,
            contentDescription = stringResource(R.string.school_logo_desc, school.name),
            contentScale = ContentScale.Fit,
            modifier = Modifier.size((size - 4).dp),
            placeholder = painterResource(R.drawable.nestbox_logo),
            error = painterResource(R.drawable.nestbox_logo),
        ) else NestboxLogo(size - 4)
    }
}

// ---- Set-up: "Where is your school's Dyson-Nestbox?" ----------------------------------------------------------
@Composable
fun SetupScreen(a: MainActivity) {
    var address by rememberSaveable { mutableStateOf("") }
    BackHandler(enabled = a.school != null) { a.screen = Screen.Schools }
    Column(
        Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().imePadding().verticalScroll(rememberScrollState()).padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Spacer(Modifier.height(12.dp))
        NestboxLogo(112)
        Text("Dyson-Nestbox", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.ExtraBold, color = Wood)
        Text(stringResource(R.string.setup_title), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = Ink, textAlign = TextAlign.Center)
        Text(stringResource(R.string.setup_intro), color = Ink, textAlign = TextAlign.Center, modifier = Modifier.widthIn(max = 480.dp))
        Button(onClick = { a.startQrScan() }, modifier = Modifier.fillMaxWidth().widthIn(max = 480.dp).height(56.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Wood)) {
            Icon(Icons.Filled.QrCodeScanner, contentDescription = null)
            Spacer(Modifier.size(10.dp))
            Text(stringResource(R.string.scan_qr), style = MaterialTheme.typography.titleMedium)
        }
        OutlinedTextField(
            value = address, onValueChange = { address = it; a.setupError = null },
            label = { Text(stringResource(R.string.address_label)) },
            placeholder = { Text(stringResource(R.string.address_hint)) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Go, autoCorrectEnabled = false),
            keyboardActions = KeyboardActions(onGo = { a.connectTyped(address) }),
            modifier = Modifier.fillMaxWidth().widthIn(max = 480.dp),
        )
        OutlinedButton(onClick = { a.connectTyped(address) }, enabled = address.isNotBlank() && !a.checking,
            modifier = Modifier.fillMaxWidth().widthIn(max = 480.dp)) { Text(stringResource(R.string.connect)) }
        if (a.checking) Row(verticalAlignment = Alignment.CenterVertically) {
            CircularProgressIndicator(Modifier.size(20.dp), strokeWidth = 2.dp); Spacer(Modifier.size(8.dp)); Text(stringResource(R.string.checking))
        }
        a.setupError?.let { Text(it, color = MaterialTheme.colorScheme.error, textAlign = TextAlign.Center) }
        TextButton(onClick = { a.useDefault() }) { Text(stringResource(R.string.use_default)) }
        Spacer(Modifier.height(8.dp))
        Text(stringResource(R.string.setup_privacy), style = MaterialTheme.typography.bodySmall, color = Ink.copy(alpha = .7f),
            textAlign = TextAlign.Center, modifier = Modifier.widthIn(max = 480.dp))
    }
}

// ---- "Is this your school?" ---------------------------------------------------------------------------
@Composable
fun ConfirmDialog(a: MainActivity, school: School, target: String) {
    val uri = LocalUriHandler.current
    AlertDialog(
        onDismissRequest = { a.confirm = null },
        icon = { SchoolLogo(school, 72) },
        title = { Text(stringResource(R.string.confirm_title), textAlign = TextAlign.Center) },
        text = {
            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
                Text(school.name, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
                Text(school.origin.removePrefix("https://"), style = MaterialTheme.typography.bodySmall)
                school.operator?.let { Text(stringResource(R.string.run_by, it), textAlign = TextAlign.Center) }
                school.privacyUrl?.let { p ->
                    TextButton(onClick = { runCatching { uri.openUri(p) } }) { Text(stringResource(R.string.privacy_link)) }
                }
            }
        },
        confirmButton = { Button(onClick = { a.connect(school, target) }) { Text(stringResource(R.string.continue_btn)) } },
        dismissButton = { TextButton(onClick = { a.confirm = null }) { Text(stringResource(R.string.back)) } },
    )
}

// ---- Your schools -------------------------------------------------------------------------------------
@Composable
fun SchoolsScreen(a: MainActivity) {
    BackHandler { if (a.school != null) a.screen = Screen.Web else a.finish() }
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            NestboxLogo(40); Spacer(Modifier.size(10.dp))
            Text(stringResource(R.string.schools_title), style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, color = Ink)
        }
        Text(stringResource(R.string.schools_intro), color = Ink)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
            items(a.schools, key = { it.origin }) { s ->
                Card(colors = CardDefaults.cardColors(containerColor = Color.White), modifier = Modifier.fillMaxWidth().clickable { a.openSchool(s) }) {
                    Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        SchoolLogo(s, 48); Spacer(Modifier.size(12.dp))
                        Column(Modifier.weight(1f)) {
                            Text(s.name, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(s.origin.removePrefix("https://"), style = MaterialTheme.typography.bodySmall)
                            if (s.origin == a.school?.origin) Text(stringResource(R.string.now_open), style = MaterialTheme.typography.labelSmall, color = Wood)
                        }
                        if (!a.managed.lockServer) IconButton(onClick = { a.removeSchool(s) }) {
                            Icon(Icons.Filled.Delete, contentDescription = stringResource(R.string.remove_school, s.name))
                        }
                    }
                }
            }
        }
        if (a.managed.lockServer) Text(stringResource(R.string.locked_note), color = Ink)
        else Button(onClick = { a.screen = Screen.Setup }, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = Wood)) {
            Text(stringResource(R.string.add_school))
        }
    }
}

// ---- The school's Dyson-Nestbox -----------------------------------------------------------------------------
@Composable
fun WebScreen(a: MainActivity) {
    val school = a.school
    val c = a.web
    if (school == null || c == null) { SetupScreen(a); return }
    BackHandler { if (c.webView.canGoBack()) c.webView.goBack() else a.finish() }
    val bar = hex(school.primary, Wood)
    var menu by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().background(Cream)) {
        // School branding: the school's logo and name, with the Dyson-Nestbox hen beside the menu.
        Surface(color = bar) {
            Row(Modifier.fillMaxWidth().statusBarsPadding().height(52.dp).padding(horizontal = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                SchoolLogo(school, 36)
                Spacer(Modifier.size(10.dp))
                Text(school.name, color = Color.White, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis,
                    style = MaterialTheme.typography.titleMedium, modifier = Modifier.weight(1f))
                Box(Modifier.clip(RoundedCornerShape(8.dp)).background(Cream).clickable { a.showAbout = true }.padding(3.dp)) { NestboxLogo(26) }
                Box {
                    IconButton(onClick = { menu = true }) { Icon(Icons.Filled.MoreVert, contentDescription = stringResource(R.string.menu), tint = Color.White) }
                    DropdownMenu(expanded = menu, onDismissRequest = { menu = false }) {
                        DropdownMenuItem(text = { Text("📷 " + stringResource(R.string.menu_capture)) }, onClick = { menu = false; a.openCapture() })
                        DropdownMenuItem(text = { Text(stringResource(R.string.menu_scan)) }, onClick = { menu = false; a.startQrScan() })
                        DropdownMenuItem(text = { Text(stringResource(R.string.menu_reload)) }, onClick = { menu = false; a.reload() })
                        DropdownMenuItem(text = { Text(stringResource(R.string.menu_browser)) }, onClick = {
                            menu = false; a.openInBrowser(c.webView.url?.takeIf { c.isOwn(it) } ?: "${school.origin}/")
                        })
                        if (!a.managed.lockServer) DropdownMenuItem(text = { Text(stringResource(R.string.menu_schools)) }, onClick = { menu = false; a.showSchools() })
                        DropdownMenuItem(text = { Text(stringResource(R.string.menu_about)) }, onClick = { menu = false; a.showAbout = true })
                    }
                }
            }
        }
        if (a.loading) LinearProgressIndicator(Modifier.fillMaxWidth().height(3.dp), color = hex(school.accent, WoodDark))
        Box(Modifier.weight(1f).fillMaxWidth().navigationBarsPadding().imePadding()) {
            // A new school gets a new WebView: key() makes Compose swap the view instead of keeping the old one.
            key(c) {
                AndroidView(factory = { _ -> c.webView.also { v -> (v.parent as? android.view.ViewGroup)?.removeView(v) } }, modifier = Modifier.fillMaxSize())
            }
            if (a.offline) Offline(a, school)
        }
    }
}

@Composable
private fun Offline(a: MainActivity, school: School) {
    Column(Modifier.fillMaxSize().background(Cream).padding(32.dp), horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp, Alignment.CenterVertically)) {
        SchoolLogo(school, 80)
        Text(stringResource(R.string.offline_title, school.name), style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center, color = Ink)
        Text(stringResource(R.string.offline_text), textAlign = TextAlign.Center, color = Ink)
        Button(onClick = { a.reload() }, colors = ButtonDefaults.buttonColors(containerColor = Wood)) { Text(stringResource(R.string.retry)) }
        // 1.3.0: no connection is no reason to miss the moment – photos and recordings are sent later.
        OutlinedButton(onClick = { a.openCapture() }) { Text("📷 " + stringResource(R.string.menu_capture)) }
        if (!a.managed.lockServer) TextButton(onClick = { a.showSchools() }) { Text(stringResource(R.string.menu_schools)) }
    }
}

/** A video playing full screen; Back (or the video's own button) returns to the page. */
@Composable
private fun Fullscreen(a: MainActivity, view: android.view.View) {
    BackHandler { a.leaveFullscreen() }
    Box(Modifier.fillMaxSize().background(Color.Black)) {
        key(view) {
            AndroidView(factory = { _ -> view.also { v -> (v.parent as? android.view.ViewGroup)?.removeView(v) } }, modifier = Modifier.fillMaxSize())
        }
    }
}

@Composable
fun AboutDialog(a: MainActivity) {
    val uri = LocalUriHandler.current
    AlertDialog(
        onDismissRequest = { a.showAbout = false },
        icon = { NestboxLogo(64) },
        title = { Text(stringResource(R.string.about_title)) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.about_text, BuildConfig.VERSION_NAME))
                a.school?.let { s ->
                    Text(stringResource(R.string.connected_to, s.name, s.origin.removePrefix("https://")), style = MaterialTheme.typography.bodySmall)
                    s.privacyUrl?.let { p -> TextButton(onClick = { a.openInBrowser(p) }) { Text(stringResource(R.string.privacy_link)) } }
                }
                TextButton(onClick = { runCatching { uri.openUri("https://codeberg.org/ndovu09/dyson-nestbox") } }) { Text(stringResource(R.string.source_code)) }
            }
        },
        confirmButton = { TextButton(onClick = { a.showAbout = false }) { Text(stringResource(R.string.close)) } },
    )
}
