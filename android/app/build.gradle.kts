// SPDX-FileCopyrightText: 2026 The Dyson Nestbox contributors
// SPDX-License-Identifier: EUPL-1.2
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "fr.dysonnestbox.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "fr.dysonnestbox.app"
        minSdk = 26          // Android 8.0 – most school and family tablets still in use
        targetSdk = 36          // Android 16: required by Google Play for new apps from 31 August 2026
        versionCode = 6
        versionName = "1.3.0"
        // The in-app test (src/androidTest, android/test-in-emulator.sh). Not part of the built app.
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // The server the app connects to until the user picks another one.
        buildConfigField("String", "DEFAULT_SERVER", "\"https://dyson-nestbox.fr\"")
        // The app understands servers that publish apiVersion 1 in /.well-known/dyson-nestbox.json.
        buildConfigField("int", "API_VERSION", "1")
    }

    // Release signing comes from environment variables, so no key is ever stored in the repository.
    signingConfigs {
        create("release") {
            val ks = System.getenv("NESTBOX_KEYSTORE")
            if (ks != null) {
                storeFile = file(ks)
                storePassword = System.getenv("NESTBOX_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("NESTBOX_KEY_ALIAS")
                keyPassword = System.getenv("NESTBOX_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            // Reproducible builds (F-Droid): leave out the git details AGP would otherwise stamp into the APK.
            vcsInfo.include = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (System.getenv("NESTBOX_KEYSTORE") != null) signingConfig = signingConfigs.getByName("release")
        }
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    // No Google Play Services, no analytics, no crash reporters: nothing below sends data anywhere.
    dependenciesInfo { includeInApk = false; includeInBundle = false }
}

// 1.33.0: the compilerOptions DSL (works with Kotlin 2.2 and is required from Kotlin 2.5, where the old
// android { kotlinOptions { jvmTarget = "17" } } stops the build with an error).
kotlin {
    compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) }
}

// Reproducible builds (F-Droid): baseline profiles can differ between machines, so they are not generated.
tasks.matching { it.name.contains("ArtProfile") }.configureEach { enabled = false }

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.12.00")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("androidx.browser:browser:1.10.0")              // Custom Tabs for "open in the browser"
    implementation("io.coil-kt:coil-compose:2.7.0")               // school logos
    implementation("com.journeyapps:zxing-android-embedded:4.3.0") // QR codes, without Google services
    implementation("androidx.work:work-runtime-ktx:2.12.0")       // the half-hourly "anything new?" check

    // Only for the in-app test on an emulator (1.9.0); never included in the app itself.
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test:rules:1.6.1")
    androidTestImplementation("androidx.test:core-ktx:1.6.1")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
