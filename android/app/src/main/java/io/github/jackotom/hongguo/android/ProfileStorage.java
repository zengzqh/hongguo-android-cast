package io.github.jackotom.hongguo.android;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.File;

/** Centralizes profile namespaces while leaving the default profile's on-disk layout unchanged. */
final class ProfileStorage {
    private ProfileStorage() {}

    private static Context app(Context context) {
        Context app = context.getApplicationContext();
        return app == null ? context : app;
    }

    static SharedPreferences preferences(Context context, String name, int mode) {
        return app(context).getSharedPreferences(ProfileSession.preferenceName(name), mode);
    }

    static File files(Context context, String relative) {
        return new File(ProfileSession.filesDirectory(app(context)), relative == null ? "" : relative);
    }

    static File files(Context context) {
        return ProfileSession.filesDirectory(app(context));
    }

    static File cache(Context context, String relative) {
        return new File(ProfileSession.cacheDirectory(app(context)), relative == null ? "" : relative);
    }

    static File cacheDirectory(Context context) {
        return ProfileSession.cacheDirectory(app(context));
    }

    static File externalFiles(Context context, String type) {
        return ProfileSession.externalDirectory(app(context).getExternalFilesDir(type));
    }

    static File externalFiles(Context context) {
        return ProfileSession.externalDirectory(app(context).getExternalFilesDir(null));
    }
}
