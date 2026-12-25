package io.github.jackotom.hongguo.android;

import android.content.Context;

/** Process-local resources whose files or preferences are profile-scoped. */
final class ProfileRuntime {
    private ProfileRuntime() {}

    private static void safely(Runnable action) {
        try { action.run(); } catch (Throwable ignored) {
            // A failed optional runtime must not roll back an already persisted profile choice.
        }
    }

    static synchronized void reset(Context context) {
        if (context == null) return;
        Context app = context.getApplicationContext();
        // Stop workers before dropping their captured store/engine instances.
        safely(TvSyncHelper::resetLanServer);
        safely(SourceService::reset);
        safely(TvBoxEngine::reset);
        safely(TvBoxJarLoader::reset);
        safely(TvBoxJsEngine::reset);
        safely(TvBoxStore::reset);
        safely(IptvStore::reset);
        safely(PlaybackCache::reset);
        safely(BatchDownloadQueue::reset);
        safely(() -> AccountSync.reset(app));
        safely(() -> OfficialAccountVault.init(app));
        safely(() -> TvBoxPanVault.init(app));
        safely(() -> SourceRuntimeState.init(app));
        safely(() -> PlaybackRuntimeConfig.install(ProfileStorage.files(app, "playback-runtime-cache.json")));
    }
}
