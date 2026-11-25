// Native bridge between the Akkuma Android app and llama.cpp.
//
// The app keeps the conversation history itself (in SQLite). On every turn it sends the
// whole conversation here; we render it with the model's own Jinja chat template, reuse
// whatever prefix is already in the KV cache, and stream the reply back through a callback.

#include <android/log.h>
#include <jni.h>

#include <algorithm>
#include <atomic>
#include <mutex>
#include <string>
#include <unistd.h>
#include <vector>

#include "chat.h"
#include "common.h"
#include "llama.h"
#include "sampling.h"

#define TAG "AkkumaEngine"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)
#define LOGW(...) __android_log_print(ANDROID_LOG_WARN, TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

namespace {

constexpr int BATCH_SIZE = 512;

llama_model               *g_model   = nullptr;
llama_context             *g_ctx     = nullptr;
common_chat_templates_ptr  g_templates;
llama_tokens               g_cached;          // tokens currently held in the KV cache (seq 0)
std::atomic<bool>          g_stop{false};
std::mutex                 g_mutex;

// stats of the last generation
int    g_stat_prompt_tokens = 0;
int    g_stat_cached_tokens = 0;
int    g_stat_gen_tokens    = 0;
double g_stat_pp_tps        = 0.0;
double g_stat_tg_tps        = 0.0;

void log_callback(ggml_log_level level, const char *text, void *) {
    int prio = ANDROID_LOG_DEFAULT;
    switch (level) {
        case GGML_LOG_LEVEL_ERROR: prio = ANDROID_LOG_ERROR; break;
        case GGML_LOG_LEVEL_WARN:  prio = ANDROID_LOG_WARN;  break;
        case GGML_LOG_LEVEL_INFO:  prio = ANDROID_LOG_INFO;  break;
        default:                   prio = ANDROID_LOG_DEBUG; break;
    }
    __android_log_write(prio, "llama.cpp", text);
}

std::string from_jstring(JNIEnv *env, jstring s) {
    if (!s) return {};
    // Go through String.getBytes("UTF-8") so 4-byte characters (emoji) survive intact.
    jclass cls = env->GetObjectClass(s);
    jmethodID getBytes = env->GetMethodID(cls, "getBytes", "(Ljava/lang/String;)[B");
    jstring charset = env->NewStringUTF("UTF-8");
    auto bytes = (jbyteArray) env->CallObjectMethod(s, getBytes, charset);
    env->DeleteLocalRef(charset);
    env->DeleteLocalRef(cls);
    const jsize len = env->GetArrayLength(bytes);
    std::string out(len, '\0');
    env->GetByteArrayRegion(bytes, 0, len, reinterpret_cast<jbyte *>(out.data()));
    env->DeleteLocalRef(bytes);
    return out;
}

// Length of `s` without a trailing, not-yet-complete UTF-8 sequence.
size_t utf8_complete_len(const std::string &s) {
    size_t n = s.size();
    size_t i = n;
    int back = 0;
    while (i > 0 && back < 4) {
        auto c = (unsigned char) s[i - 1];
        if ((c & 0xC0) != 0x80) {             // lead byte or ASCII
            int need = 1;
            if ((c & 0xE0) == 0xC0) need = 2;
            else if ((c & 0xF0) == 0xE0) need = 3;
            else if ((c & 0xF8) == 0xF0) need = 4;
            return (n - (i - 1) >= (size_t) need) ? n : i - 1;
        }
        --i;
        ++back;
    }
    return n;
}

jstring to_jstring(JNIEnv *env, const std::string &s) {
    const size_t len = utf8_complete_len(s);
    jbyteArray arr = env->NewByteArray((jsize) len);
    env->SetByteArrayRegion(arr, 0, (jsize) len, reinterpret_cast<const jbyte *>(s.data()));
    jclass strCls = env->FindClass("java/lang/String");
    jmethodID ctor = env->GetMethodID(strCls, "<init>", "([BLjava/lang/String;)V");
    jstring charset = env->NewStringUTF("UTF-8");
    auto out = (jstring) env->NewObject(strCls, ctor, arr, charset);
    env->DeleteLocalRef(arr);
    env->DeleteLocalRef(charset);
    env->DeleteLocalRef(strCls);
    return out;
}

void free_context() {
    if (g_ctx) { llama_free(g_ctx); g_ctx = nullptr; }
    g_cached.clear();
}

void free_all() {
    free_context();
    g_templates.reset();
    if (g_model) { llama_model_free(g_model); g_model = nullptr; }
}

// Tokenize the rendered prompt. Template text may contain special tokens; text that came
// from the user must not be parsed for special tokens (prevents prompt-format injection).
llama_tokens tokenize_prompt(const common_chat_prompt &prompt) {
    const llama_vocab *vocab = llama_model_get_vocab(g_model);
    llama_tokens out;
    bool first = true;
    for (const auto &part : prompt.parts) {
        if (part.text.empty()) continue;
        auto toks = common_tokenize(vocab, part.text, /*add_special*/ first, /*parse_special*/ !part.is_input);
        out.insert(out.end(), toks.begin(), toks.end());
        first = false;
    }
    return out;
}

// Decode tokens[from..] on top of what is already cached; last token produces logits.
bool decode_from(const llama_tokens &tokens, size_t from) {
    common_batch batch(g_ctx);
    for (size_t i = from; i < tokens.size(); i += BATCH_SIZE) {
        if (g_stop.load()) return false;
        const size_t end = std::min(tokens.size(), i + BATCH_SIZE);
        batch.clear();
        for (size_t j = i; j < end; ++j) {
            batch.add(tokens[j], (llama_pos) j, 0, j == tokens.size() - 1);
        }
        if (llama_process(g_ctx, LLAMA_PROCESS_TYPE_DECODE, batch.get()) != 0) {
            LOGE("decode failed at token %zu", i);
            return false;
        }
        g_cached.insert(g_cached.end(), tokens.begin() + (long) i, tokens.begin() + (long) end);
    }
    return true;
}

} // namespace

extern "C" {

JNIEXPORT void JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeInit(JNIEnv *env, jobject, jstring jlibdir) {
    llama_log_set(log_callback, nullptr);
    const std::string dir = from_jstring(env, jlibdir);
    ggml_backend_load_all_from_path(dir.c_str());
    llama_backend_init();
    LOGI("backend ready: %s", llama_print_system_info());
}

// Returns 0 on success, 1 model load failure, 2 context failure.
JNIEXPORT jint JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeLoad(JNIEnv *env, jobject, jstring jpath, jint n_ctx,
                                               jint n_threads, jboolean use_mmap) {
    std::lock_guard<std::mutex> lock(g_mutex);
    free_all();

    const std::string path = from_jstring(env, jpath);
    llama_model_params mp = llama_model_default_params();
    (void) use_mmap;   // default load mode memory-maps the file
    LOGI("loading model %s", path.c_str());
    g_model = llama_model_load_from_file(path.c_str(), mp);
    if (!g_model) return 1;

    int threads = n_threads;
    if (threads <= 0) {
        const int cores = (int) sysconf(_SC_NPROCESSORS_ONLN);
        threads = std::max(2, std::min(6, cores - 2));
    }

    llama_context_params cp = llama_context_default_params();
    cp.n_ctx           = (uint32_t) n_ctx;
    cp.n_batch         = BATCH_SIZE;
    cp.n_ubatch        = BATCH_SIZE;
    cp.n_threads       = threads;
    cp.n_threads_batch = threads;
    g_ctx = llama_init_from_model(g_model, cp);
    if (!g_ctx) { free_all(); return 2; }

    g_templates = common_chat_templates_init(g_model, "");
    LOGI("model ready: ctx=%d threads=%d", n_ctx, threads);
    return 0;
}

JNIEXPORT jstring JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeModelInfo(JNIEnv *env, jobject) {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (!g_model) return to_jstring(env, "");
    char desc[256];
    llama_model_desc(g_model, desc, sizeof(desc));
    const double gib = double(llama_model_size(g_model)) / (1024.0 * 1024.0 * 1024.0);
    const double params = double(llama_model_n_params(g_model)) / 1e9;
    char buf[400];
    snprintf(buf, sizeof(buf), "%s · %.1fB params · %.2f GiB", desc, params, gib);
    return to_jstring(env, buf);
}

JNIEXPORT void JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeStop(JNIEnv *, jobject) {
    g_stop.store(true);
}

// Generate a reply. `callback.onUpdate(content, reasoning)` is invoked as text streams in;
// it returns false to stop early. Returns 0 ok, 1 not loaded, 2 decode failure, 3 prompt too long.
JNIEXPORT jint JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeGenerate(JNIEnv *env, jobject, jobjectArray jroles,
                                                   jobjectArray jcontents, jfloat temp, jfloat top_p,
                                                   jint top_k, jfloat min_p, jfloat repeat_penalty,
                                                   jint max_tokens, jboolean thinking, jobject callback) {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (!g_model || !g_ctx) return 1;
    g_stop.store(false);

    jclass cbCls = env->GetObjectClass(callback);
    jmethodID onUpdate = env->GetMethodID(cbCls, "onUpdate", "(Ljava/lang/String;Ljava/lang/String;)Z");

    std::vector<common_chat_msg> msgs;
    const jsize n = env->GetArrayLength(jroles);
    for (jsize i = 0; i < n; ++i) {
        auto r = (jstring) env->GetObjectArrayElement(jroles, i);
        auto c = (jstring) env->GetObjectArrayElement(jcontents, i);
        common_chat_msg m;
        m.role = from_jstring(env, r);
        m.content = from_jstring(env, c);
        msgs.push_back(std::move(m));
        env->DeleteLocalRef(r);
        env->DeleteLocalRef(c);
    }

    const llama_vocab *vocab = llama_model_get_vocab(g_model);
    const int n_ctx = (int) llama_n_ctx(g_ctx);
    const int reserve = std::min(max_tokens, n_ctx / 2);

    // Render the conversation; drop the oldest turns until it fits the context window.
    common_chat_session session;
    llama_tokens prompt;
    while (true) {
        common_chat_templates_inputs in;
        in.messages = msgs;
        in.use_jinja = true;
        in.add_generation_prompt = true;
        in.enable_thinking = thinking;
        in.reasoning_format = COMMON_REASONING_FORMAT_AUTO;
        try {
            session = common_chat_session(g_templates.get(), vocab, in);
        } catch (const std::exception &e) {
            LOGE("chat template failed: %s", e.what());
            return 2;
        }
        prompt = tokenize_prompt(session.prompt());
        if ((int) prompt.size() + reserve <= n_ctx) break;

        // find the first non-system message and drop it (keep at least the last message)
        size_t first = (!msgs.empty() && msgs[0].role == "system") ? 1 : 0;
        if (msgs.size() <= first + 1) return 3;
        msgs.erase(msgs.begin() + (long) first);
        LOGW("conversation too long, dropped oldest message (%zu left)", msgs.size());
    }

    // Reuse the cached prefix.
    size_t n_past = 0;
    while (n_past < g_cached.size() && n_past < prompt.size() && g_cached[n_past] == prompt[n_past]) ++n_past;
    if (n_past == prompt.size()) --n_past;   // must decode at least one token to get logits
    llama_memory_t mem = llama_get_memory(g_ctx);
    if (!llama_memory_seq_rm(mem, 0, (llama_pos) n_past, -1)) {
        // some architectures (recurrent / looped state) can't trim partially
        llama_memory_clear(mem, false);
        n_past = 0;
    }
    g_cached.resize(n_past);

    const int64_t t0 = ggml_time_us();
    if (!decode_from(prompt, n_past)) {
        llama_memory_clear(mem, false);
        g_cached.clear();
        return g_stop.load() ? 0 : 2;
    }
    const int64_t t1 = ggml_time_us();

    common_params_sampling sp;
    sp.temp           = temp;
    sp.top_p          = top_p;
    sp.top_k          = top_k;
    sp.min_p          = min_p;
    sp.penalty_repeat = repeat_penalty;
    session.apply_sampling(sp);
    common_sampler *smpl = common_sampler_init(g_model, sp);
    if (!smpl) return 2;

    const auto &stops = session.additional_stops();
    common_batch batch(g_ctx);
    int generated = 0;
    int rc = 0;
    std::string raw;
    bool keep_going = true;

    while (keep_going && generated < max_tokens && !g_stop.load()) {
        if ((int) g_cached.size() >= n_ctx - 1) { LOGW("context full"); break; }

        const llama_token tok = common_sampler_sample(smpl, g_ctx, -1);
        common_sampler_accept(smpl, tok, true);
        if (llama_vocab_is_eog(vocab, tok)) break;

        const std::string piece = common_token_to_piece(vocab, tok, true);
        raw += piece;
        common_chat_input chunk;
        chunk.append(piece, tok);
        const common_chat_msg &msg = session.feed(chunk);

        batch.clear();
        batch.add(tok, (llama_pos) g_cached.size(), 0, true);
        if (llama_process(g_ctx, LLAMA_PROCESS_TYPE_DECODE, batch.get()) != 0) { rc = 2; break; }
        g_cached.push_back(tok);
        ++generated;

        bool hit_stop = false;
        for (const auto &s : stops) {
            if (!s.empty() && raw.size() >= s.size() && raw.compare(raw.size() - s.size(), s.size(), s) == 0) {
                hit_stop = true;
                break;
            }
        }

        jstring jc = to_jstring(env, msg.content);
        jstring jr = to_jstring(env, msg.reasoning_content);
        keep_going = env->CallBooleanMethod(callback, onUpdate, jc, jr) && !hit_stop;
        env->DeleteLocalRef(jc);
        env->DeleteLocalRef(jr);
        if (env->ExceptionCheck()) { env->ExceptionClear(); break; }
    }

    // final parse (non-partial) so trailing markup is resolved
    try {
        const common_chat_msg &fin = session.finish();
        jstring jc = to_jstring(env, fin.content);
        jstring jr = to_jstring(env, fin.reasoning_content);
        env->CallBooleanMethod(callback, onUpdate, jc, jr);
        env->DeleteLocalRef(jc);
        env->DeleteLocalRef(jr);
        if (env->ExceptionCheck()) env->ExceptionClear();
    } catch (const std::exception &e) {
        LOGW("final parse failed: %s", e.what());
    }

    const int64_t t2 = ggml_time_us();
    common_sampler_free(smpl);
    env->DeleteLocalRef(cbCls);

    g_stat_prompt_tokens = (int) prompt.size();
    g_stat_cached_tokens = (int) n_past;
    g_stat_gen_tokens    = generated;
    g_stat_pp_tps = (t1 > t0) ? double(prompt.size() - n_past) / (double(t1 - t0) / 1e6) : 0.0;
    g_stat_tg_tps = (t2 > t1 && generated > 0) ? double(generated) / (double(t2 - t1) / 1e6) : 0.0;
    return rc;
}

JNIEXPORT jdoubleArray JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeLastStats(JNIEnv *env, jobject) {
    jdouble vals[5] = {(double) g_stat_prompt_tokens, (double) g_stat_cached_tokens,
                       (double) g_stat_gen_tokens, g_stat_pp_tps, g_stat_tg_tps};
    jdoubleArray arr = env->NewDoubleArray(5);
    env->SetDoubleArrayRegion(arr, 0, 5, vals);
    return arr;
}

JNIEXPORT void JNICALL
Java_com_akkuma_chat_llm_LlamaEngine_nativeUnload(JNIEnv *, jobject) {
    g_stop.store(true);
    std::lock_guard<std::mutex> lock(g_mutex);
    free_all();
}

} // extern "C"
