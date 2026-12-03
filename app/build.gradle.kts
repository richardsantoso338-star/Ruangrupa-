import java.io.ByteArrayOutputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
    id("com.google.devtools.ksp")
}

val envProps = Properties().apply {
    val exampleFile = rootProject.file(".env.example")
    if (exampleFile.isFile) {
        exampleFile.inputStream().use { load(it) }
    }
    val envFile = rootProject.file(".env")
    if (envFile.isFile) {
        envFile.inputStream().use { load(it) }
    }
}

fun resolveEnvConfig(key: String, fallback: String): String {
    val raw = System.getenv(key) ?: envProps.getProperty(key) ?: fallback
    val escaped = raw.replace("\\", "\\\\").replace("\"", "\\\"")
    return "\"$escaped\""
}

android {
    namespace = "com.simplecrm.portal"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.aistudio.simplecrm.portal"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

        buildConfigField("String", "PAYMENT_GATEWAY_PROVIDER", resolveEnvConfig("PAYMENT_GATEWAY_PROVIDER", "UNCONFIGURED"))
        buildConfigField("String", "PAYMENT_GATEWAY_MERCHANT_ID", resolveEnvConfig("PAYMENT_GATEWAY_MERCHANT_ID", ""))
        buildConfigField("String", "PAYMENT_GATEWAY_CLIENT_KEY", resolveEnvConfig("PAYMENT_GATEWAY_CLIENT_KEY", ""))
        buildConfigField("String", "PAYMENT_GATEWAY_SERVER_KEY", resolveEnvConfig("PAYMENT_GATEWAY_SERVER_KEY", ""))
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
        unitTests.isIncludeAndroidResources = true
    }

    val generatedSourceBundleDir = layout.buildDirectory.dir("generated/source_bundle_assets")

    sourceSets {
        getByName("main") {
            assets.srcDir(generatedSourceBundleDir)
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

val generateSourceBundle = tasks.register("generateSourceBundle") {
    val rootDirFile = rootProject.projectDir
    val appDirFile = project.projectDir
    val outDir = layout.buildDirectory.dir("generated/source_bundle_assets")

    outputs.dir(outDir)
    outputs.upToDateWhen { false }

    doLast {
        val targetDir = outDir.get().asFile
        targetDir.mkdirs()
        val bundleFile = File(targetDir, "source_code_bundle.txt")
        val rootBundleFile = File(rootDirFile, "MallHuntAI_AllCode.txt")

        val includedExtensions = setOf("kt", "kts", "xml", "html", "properties", "md")
        val rootFiles = listOf(
            File(rootDirFile, "settings.gradle.kts"),
            File(rootDirFile, "build.gradle.kts"),
            File(rootDirFile, "gradle.properties"),
            File(appDirFile, "build.gradle.kts")
        ).filter { it.isFile }

        val srcTreeFiles = File(appDirFile, "src")
            .walkTopDown()
            .filter { file ->
                file.isFile &&
                    file.extension.lowercase() in includedExtensions &&
                    !file.path.contains("${File.separator}build${File.separator}")
            }
            .sortedBy { it.relativeTo(rootDirFile).path }
            .toList()

        val allFiles = (rootFiles + srcTreeFiles).distinctBy { it.canonicalPath }

        bundleFile.bufferedWriter(Charsets.UTF_8).use { writer ->
            writer.appendLine("// ========================================================")
            writer.appendLine("// MallHunt AI — Full Project Source Code Bundle")
            writer.appendLine("// Total Files: ${allFiles.size}")
            writer.appendLine("// ========================================================")
            writer.appendLine()
            allFiles.forEachIndexed { index, file ->
                val relPath = file.relativeTo(rootDirFile).invariantSeparatorsPath
                val content = file.readText(Charsets.UTF_8)
                writer.appendLine("===== FILE [${index + 1}/${allFiles.size}]: $relPath =====")
                writer.append(content)
                if (!content.endsWith("\n")) {
                    writer.appendLine()
                }
                writer.appendLine()
            }
        }
        bundleFile.copyTo(rootBundleFile, overwrite = true)
        val previewHtml = File(rootDirFile, "MallHuntAI_Preview.html")
        if (previewHtml.isFile) {
            previewHtml.copyTo(File(targetDir, "mallhunt_preview.html"), overwrite = true)
        }

        // Write valid multi-page A4 PDF named kode.pdf directly at workspace root for ZIP downloads
        val rootPdfFile = File(rootDirFile, "kode.pdf")
        val allLines = mutableListOf<String>()
        allLines += "MallHunt AI - Full Source Code (${allFiles.size} files)"
        allLines += "================================================================"
        allLines += ""
        allFiles.forEachIndexed { idx, file ->
            val relPath = file.relativeTo(rootDirFile).invariantSeparatorsPath
            allLines += "===== FILE [${idx + 1}/${allFiles.size}]: $relPath ====="
            file.readLines(Charsets.UTF_8).forEach { raw ->
                val clean = raw.replace("\t", "    ").map { ch ->
                    if (ch.code in 32..126) ch else ' '
                }.joinToString("")
                if (clean.isEmpty()) {
                    allLines += ""
                } else {
                    var offset = 0
                    while (offset < clean.length) {
                        val end = (offset + 96).coerceAtMost(clean.length)
                        allLines += clean.substring(offset, end)
                        offset = end
                    }
                }
            }
            allLines += ""
        }

        val linesPerPage = 74
        val pages = allLines.chunked(linesPerPage).ifEmpty { listOf(listOf("Empty")) }
        val pageCount = pages.size
        // Object layout:
        // 1: Catalog, 2: Pages, 3: Courier Font, 4..(4+pageCount-1): Page objects, (4+pageCount)..: Content streams
        val totalObjects = 3 + pageCount * 2
        val offsets = LongArray(totalObjects + 1)
        val pdfOut = ByteArrayOutputStream()
        fun emit(s: String) = pdfOut.write(s.toByteArray(Charsets.US_ASCII))
        fun escPdf(s: String) = s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

        emit("%PDF-1.4\n")

        offsets[1] = pdfOut.size().toLong()
        emit("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n")

        offsets[2] = pdfOut.size().toLong()
        val kids = (0 until pageCount).joinToString(" ") { "${4 + it} 0 R" }
        emit("2 0 obj\n<< /Type /Pages /Kids [ $kids ] /Count $pageCount >>\nendobj\n")

        offsets[3] = pdfOut.size().toLong()
        emit("3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n")

        for (i in 0 until pageCount) {
            val pageObjId = 4 + i
            val contentObjId = 4 + pageCount + i
            offsets[pageObjId] = pdfOut.size().toLong()
            emit("$pageObjId 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents $contentObjId 0 R >>\nendobj\n")
        }

        for (i in 0 until pageCount) {
            val contentObjId = 4 + pageCount + i
            val streamSb = StringBuilder()
            streamSb.append("BT\n/F1 7.5 Tf\n28 812 Td\n10.2 TL\n")
            pages[i].forEach { line ->
                streamSb.append("(").append(escPdf(line)).append(") Tj T*\n")
            }
            streamSb.append("0 -6 Td\n(kode.pdf - Hal ").append(i + 1).append("/").append(pageCount).append(") Tj\nET\n")
            val streamBytes = streamSb.toString().toByteArray(Charsets.US_ASCII)
            offsets[contentObjId] = pdfOut.size().toLong()
            emit("$contentObjId 0 obj\n<< /Length ${streamBytes.size} >>\nstream\n")
            pdfOut.write(streamBytes)
            emit("endstream\nendobj\n")
        }

        val xrefPos = pdfOut.size().toLong()
        emit("xref\n0 ${totalObjects + 1}\n")
        emit("0000000000 65535 f \n")
        for (objId in 1..totalObjects) {
            emit("${offsets[objId].toString().padStart(10, '0')} 00000 n \n")
        }
        emit("trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n$xrefPos\n%%EOF\n")
        rootPdfFile.writeBytes(pdfOut.toByteArray())
    }
}

tasks.configureEach {
    if ((name.startsWith("merge") && name.endsWith("Assets")) ||
        (name.startsWith("compress") && name.endsWith("Assets")) ||
        (name.startsWith("package") && name.endsWith("Assets")) ||
        (name.startsWith("generate") && name.endsWith("LintReportModel")) ||
        (name.startsWith("generate") && name.endsWith("LintModel")) ||
        name.startsWith("lintAnalyze") ||
        name.startsWith("lintVitalAnalyze")
    ) {
        dependsOn(generateSourceBundle)
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.8.7")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")

    implementation(platform("androidx.compose:compose-bom:2024.11.00"))
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material3:material3-window-size-class")
    implementation("androidx.compose.material:material-icons-extended")

    // Networking, HTML parsing, WebViewAssetLoader, Media (Coil + Media3), and periodic WorkManager
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    implementation("org.jsoup:jsoup:1.18.1")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("io.coil-kt:coil-compose:2.7.0")
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-ui:1.5.1")
    implementation("androidx.work:work-runtime-ktx:2.9.1")

    implementation("androidx.room:room-runtime:2.6.1")
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")

    implementation("androidx.navigation:navigation-compose:2.8.5")
    implementation("androidx.datastore:datastore-preferences:1.1.1")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.7.3")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
    testImplementation("org.robolectric:robolectric:4.14.1")
    testImplementation("androidx.test:core-ktx:1.6.1")
    testImplementation("androidx.room:room-testing:2.6.1")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.9.0")
    testImplementation("androidx.compose.ui:ui-test-junit4")
    debugImplementation("androidx.compose.ui:ui-test-manifest")
}
