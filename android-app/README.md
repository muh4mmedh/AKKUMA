# Akkuma: offline AI chat for Android

An Android chat app that runs the
[Inkling 2 Mini Uncensored](https://huggingface.co/AtomicChat/Inkling-2-Mini-Uncensored-GGUF)
GGUF model entirely on the phone with [llama.cpp](https://github.com/ggml-org/llama.cpp).
Nothing is sent to a server.

## Features

- Chat UI built with Material 3 / Jetpack Compose. It has light and dark themes and wallpaper-based dynamic color.
- Chats are saved locally in SQLite. You can search, rename, pin, delete, share or export them.
- Replies stream in token by token. You can stop, regenerate, edit a message and resend it, and copy text.
- Markdown rendering with code blocks you can copy.
- The model's "thinking" (reasoning) shows in a collapsible card.
- The model downloads from Hugging Face inside the app. You can also load any `.gguf` file already on the phone.
- Settings for system prompt, temperature, top-p/k, min-p, repeat penalty, reply length, context size, threads and thinking mode.

## About the model size

Inkling 2 Mini is a 26B mixture-of-experts model (3.4B active per token). Its smallest GGUF is
**8.7 GB**, so it can't be packed inside an APK. Android and Play limits make an APK that size
impractical. Instead, the first-launch screen downloads it once:

| Build  | Size    | Suggested phone RAM |
|--------|---------|---------------------|
| IQ2_M  | 8.7 GB  | 12 GB+              |
| IQ3_S  | 13.3 GB | 16 GB+              |
| Q4_K   | 16.5 GB | 18 GB+              |

After that the app works fully offline. On phones with less RAM, use the file picker to load a smaller GGUF chat model.

## Building

Requirements: JDK 17+, Android SDK (platform 36), NDK `29.0.13113456`, CMake `3.31.6`.

```bash
cd android-app
./gradlew assembleRelease
# APK: app/build/outputs/apk/release/app-release.apk
```

The build fetches llama.cpp at tag `b12709` automatically. Inkling 2 needs b12600 or newer.
To use an existing checkout instead, run `./gradlew assembleRelease -PllamaCppDir=/path/to/llama.cpp`.

Every push also builds the APK with GitHub Actions (`.github/workflows/android-apk.yml`). Download it from
the run's **Artifacts** section.

The release APK is signed with the debug key so you can sideload it right away. Use your own signing key before
you publish it anywhere.
