plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.bugcollector.game"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.bugcollector.game"
        minSdk = 26
        targetSdk = 35
        versionCode = 2
        versionName = "0.2-prototype"
    }

    // The game itself lives in ../../web (HTML/CSS/JS) and is shipped as the APK's assets,
    // so the same files run in a browser for quick iteration.
    sourceSets["main"].assets.srcDirs("../../web")

    buildTypes {
        release {
            isMinifyEnabled = false
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
