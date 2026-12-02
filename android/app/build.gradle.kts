import groovy.json.JsonSlurper

// One APK per language. Each product flavor is one app in apps.json:
// its own package name, app name, brand color, and content.
// Run `npm run android:assets` from the repo root before building, so each flavor has its content.json.

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

@Suppress("UNCHECKED_CAST")
val appList: List<Map<String, Any>> = run {
    val root = JsonSlurper().parse(file("../../apps.json")) as Map<String, Any>
    root["apps"] as List<Map<String, Any>>
}

android {
    namespace = "com.kidsapp.app"
    compileSdk = 36

    defaultConfig {
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
    }

    flavorDimensions += "language"
    productFlavors {
        appList.forEach { app ->
            val appId = app["id"] as String
            create(appId) {
                dimension = "language"
                applicationId = "com.kidsapp.$appId"
                buildConfigField("String", "THEME_COLOR", "\"${app["themeColor"]}\"")
                buildConfigField("String", "LANG_TAG", "\"${app["locale"]}\"")
            }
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

    buildTypes {
        release {
            isMinifyEnabled = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("com.kidsapp:core:1.0.0")

    val composeBom = platform("androidx.compose:compose-bom:2025.01.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-core")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.datastore:datastore-preferences:1.1.1")
}
