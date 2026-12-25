package io.github.jackotom.hongguo.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Base64;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.UUID;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * App-local user profiles. The registry is deliberately outside profile namespaces so it can be
 * read by the lock screen. The default profile keeps the original files/preferences for upgrades.
 * Passwords are verified with salted PBKDF2; neither plaintext passwords nor verifiers are exposed
 * through status JSON.
 */
final class ProfileSession {
    static final String DEFAULT_ID = "default";
    private static final String REGISTRY_FILE = "hongguo_profiles_v1";
    private static final String KEY_REGISTRY = "registry";
    private static final int MAX_PROFILES = 8;
    private static final int PBKDF2_ITERATIONS = 60_000;
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final Object LOCK = new Object();

    private static boolean initialized;
    private static String currentId = DEFAULT_ID;
    private static boolean unlocked = true;

    private ProfileSession() {}

    private static SharedPreferences registryPrefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(REGISTRY_FILE, Context.MODE_PRIVATE);
    }

    private static JSONObject readRegistry(Context context) throws Exception {
        String raw = registryPrefs(context).getString(KEY_REGISTRY, "");
        JSONObject registry;
        if (raw == null || raw.trim().isEmpty()) {
            registry = new JSONObject().put("currentId", DEFAULT_ID).put("profiles", new JSONArray()
                .put(new JSONObject().put("id", DEFAULT_ID).put("name", "默认用户").put("passwordHash", "").put("createdAt", System.currentTimeMillis())));
            registryPrefs(context).edit().putString(KEY_REGISTRY, registry.toString()).commit();
            return registry;
        }
        registry = new JSONObject(raw);
        JSONArray profiles = registry.optJSONArray("profiles");
        if (profiles == null) profiles = new JSONArray();
        boolean hasDefault = false;
        for (int i = 0; i < profiles.length(); i++) {
            JSONObject row = profiles.optJSONObject(i);
            if (row == null || !validId(row.optString("id", ""))) continue;
            if (DEFAULT_ID.equals(row.optString("id"))) hasDefault = true;
        }
        if (!hasDefault) profiles.put(new JSONObject().put("id", DEFAULT_ID).put("name", "默认用户").put("passwordHash", "").put("createdAt", System.currentTimeMillis()));
        registry.put("profiles", profiles);
        String selected = registry.optString("currentId", DEFAULT_ID);
        if (find(registry, selected) == null) selected = DEFAULT_ID;
        registry.put("currentId", selected);
        return registry;
    }

    private static void writeRegistry(Context context, JSONObject registry) throws Exception {
        if (!registryPrefs(context).edit().putString(KEY_REGISTRY, registry.toString()).commit()) {
            throw new IOException("用户资料保存未完成，请检查存储空间");
        }
    }

    private static boolean validId(String id) {
        return id != null && id.matches("(?:default|p_[a-f0-9]{32})");
    }

    private static JSONObject find(JSONObject registry, String id) {
        JSONArray profiles = registry == null ? null : registry.optJSONArray("profiles");
        if (profiles == null || id == null) return null;
        for (int i = 0; i < profiles.length(); i++) {
            JSONObject row = profiles.optJSONObject(i);
            if (row != null && id.equals(row.optString("id", ""))) return row;
        }
        return null;
    }

    static synchronized void init(Context context) {
        if (context == null || initialized) return;
        synchronized (LOCK) {
            if (initialized) return;
            try {
                JSONObject registry = readRegistry(context);
                currentId = registry.optString("currentId", DEFAULT_ID);
                JSONObject current = find(registry, currentId);
                unlocked = current == null || current.optString("passwordHash", "").isEmpty();
                initialized = true;
            } catch (Exception invalid) {
                // A corrupt registry must not silently expose another user's data. Keep the safe
                // default lock state and let the profile screen report a recoverable error.
                currentId = DEFAULT_ID;
                unlocked = false;
                initialized = true;
            }
        }
    }

    static String currentId() {
        synchronized (LOCK) { return currentId; }
    }

    static boolean isDefault() {
        return DEFAULT_ID.equals(currentId());
    }

    static boolean isLocked() {
        synchronized (LOCK) { return initialized && !unlocked; }
    }

    static void requireUnlocked() throws IOException {
        if (isLocked()) throw new IOException("请先解锁当前用户");
    }

    private static boolean useProfileNamespace() {
        synchronized (LOCK) { return initialized && unlocked && !DEFAULT_ID.equals(currentId); }
    }

    static String preferenceName(String base) {
        synchronized (LOCK) {
            if (initialized && !unlocked) return "locked__" + base;
            return useProfileNamespace() ? "profile_" + currentId + "__" + base : base;
        }
    }

    static File filesDirectory(Context context) {
        File base = context.getApplicationContext().getFilesDir();
        synchronized (LOCK) {
            if (initialized && !unlocked) return new File(base, "locked");
            return useProfileNamespace() ? new File(base, "profiles/" + currentId) : base;
        }
    }

    static File cacheDirectory(Context context) {
        File base = context.getApplicationContext().getCacheDir();
        synchronized (LOCK) {
            if (initialized && !unlocked) return new File(base, "locked");
            return useProfileNamespace() ? new File(base, "profiles/" + currentId) : base;
        }
    }

    static File externalDirectory(File base) {
        if (base == null) return null;
        synchronized (LOCK) {
            if (initialized && !unlocked) return new File(base, "locked");
            return useProfileNamespace() ? new File(base, "profiles/" + currentId) : base;
        }
    }

    /** Drops process-local stores after a profile or lock-state transition. */
    static void resetRuntime(Context context) {
        ProfileRuntime.reset(context);
    }

    static synchronized JSONObject status(Context context) throws Exception {
        init(context);
        synchronized (LOCK) {
            JSONObject registry = readRegistry(context);
            JSONArray source = registry.optJSONArray("profiles");
            JSONArray rows = new JSONArray();
            for (int i = 0; i < source.length(); i++) {
                JSONObject row = source.optJSONObject(i);
                if (row == null || !validId(row.optString("id", ""))) continue;
                String id = row.optString("id");
                rows.put(new JSONObject()
                    .put("id", id)
                    .put("name", row.optString("name", id))
                    .put("hasPassword", !row.optString("passwordHash", "").isEmpty())
                    .put("current", id.equals(currentId))
                    .put("locked", id.equals(currentId) && !unlocked));
            }
            JSONObject current = find(registry, currentId);
            return new JSONObject()
                .put("currentId", currentId)
                .put("currentName", current == null ? "默认用户" : current.optString("name", "默认用户"))
                .put("locked", !unlocked)
                .put("profiles", rows);
        }
    }

    static synchronized JSONObject createProfile(Context context, String rawName, String password) throws Exception {
        init(context);
        String name = cleanName(rawName);
        String cleanPassword = cleanPassword(password);
        synchronized (LOCK) {
            JSONObject registry = readRegistry(context);
            JSONArray profiles = registry.optJSONArray("profiles");
            if (profiles.length() >= MAX_PROFILES) throw new IOException("最多创建 " + MAX_PROFILES + " 个用户");
            String id = "p_" + UUID.randomUUID().toString().replace("-", "");
            profiles.put(new JSONObject().put("id", id).put("name", name)
                .put("passwordHash", cleanPassword.isEmpty() ? "" : hashPassword(cleanPassword))
                .put("createdAt", System.currentTimeMillis()));
            registry.put("profiles", profiles);
            writeRegistry(context, registry);
            return status(context).put("createdId", id);
        }
    }

    static JSONObject selectProfile(Context context, String id) throws Exception {
        init(context);
        JSONObject result;
        synchronized (LOCK) {
            JSONObject registry = readRegistry(context);
            JSONObject selected = find(registry, id);
            if (selected == null) throw new IOException("用户不存在");
            currentId = id;
            unlocked = selected.optString("passwordHash", "").isEmpty();
            registry.put("currentId", id);
            writeRegistry(context, registry);
            result = status(context);
        }
        resetRuntime(context);
        return result;
    }

    static JSONObject unlock(Context context, String id, String password) throws Exception {
        init(context);
        JSONObject result;
        synchronized (LOCK) {
            JSONObject registry = readRegistry(context);
            JSONObject selected = find(registry, id);
            if (selected == null) throw new IOException("用户不存在");
            String verifier = selected.optString("passwordHash", "");
            if (!verifier.isEmpty() && !verifyPassword(password == null ? "" : password, verifier)) {
                throw new IOException("密码不正确，请重试");
            }
            currentId = id;
            unlocked = true;
            registry.put("currentId", id);
            writeRegistry(context, registry);
            result = status(context);
        }
        resetRuntime(context);
        return result;
    }

    static JSONObject lock(Context context) throws Exception {
        init(context);
        JSONObject result;
        synchronized (LOCK) {
            JSONObject registry = readRegistry(context);
            JSONObject current = find(registry, currentId);
            if (current != null && !current.optString("passwordHash", "").isEmpty()) unlocked = false;
            result = status(context);
        }
        resetRuntime(context);
        return result;
    }

    static JSONObject setPassword(Context context, String id, String currentPassword, String newPassword) throws Exception {
        init(context);
        String cleanNew = cleanPassword(newPassword);
        JSONObject result;
        synchronized (LOCK) {
            JSONObject registry = readRegistry(context);
            JSONObject selected = find(registry, id);
            if (selected == null) throw new IOException("用户不存在");
            String old = selected.optString("passwordHash", "");
            if (!old.isEmpty() && !verifyPassword(currentPassword == null ? "" : currentPassword, old)) {
                throw new IOException("原密码不正确");
            }
            selected.put("passwordHash", cleanNew.isEmpty() ? "" : hashPassword(cleanNew));
            writeRegistry(context, registry);
            if (id.equals(currentId)) unlocked = cleanNew.isEmpty();
            result = status(context);
        }
        resetRuntime(context);
        return result;
    }

    private static String cleanName(String value) throws IOException {
        String name = value == null ? "" : value.trim();
        if (name.isEmpty() || name.length() > 32 || name.matches(".*[\\p{Cc}].*")) throw new IOException("请输入 1–32 个字符的用户名称");
        return name;
    }

    private static String cleanPassword(String value) throws IOException {
        String password = value == null ? "" : value;
        if (!password.isEmpty() && (password.length() < 4 || password.length() > 128)) {
            throw new IOException("密码长度须为 4–128 个字符；留空表示不设密码");
        }
        return password;
    }

    private static String hashPassword(String password) throws Exception {
        byte[] salt = new byte[16];
        RANDOM.nextBytes(salt);
        byte[] hash = pbkdf2(password, salt, PBKDF2_ITERATIONS);
        return "v1$" + PBKDF2_ITERATIONS + "$" + Base64.encodeToString(salt, Base64.NO_WRAP)
            + "$" + Base64.encodeToString(hash, Base64.NO_WRAP);
    }

    private static boolean verifyPassword(String password, String verifier) {
        try {
            String[] parts = verifier.split("\\$", -1);
            if (parts.length != 4 || !"v1".equals(parts[0])) return false;
            int iterations = Integer.parseInt(parts[1]);
            if (iterations < 10_000 || iterations > 1_000_000) return false;
            byte[] salt = Base64.decode(parts[2], Base64.NO_WRAP);
            byte[] expected = Base64.decode(parts[3], Base64.NO_WRAP);
            if (salt.length != 16 || expected.length != 32) return false;
            return MessageDigest.isEqual(expected, pbkdf2(password, salt, iterations));
        } catch (Exception invalid) {
            return false;
        }
    }

    private static byte[] pbkdf2(String password, byte[] salt, int iterations) throws Exception {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, 256);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA1").generateSecret(spec).getEncoded();
        } finally {
            spec.clearPassword();
        }
    }

    /** Test seam; production code never calls this to bypass the lock screen. */
    static synchronized void resetForTest() {
        initialized = false;
        currentId = DEFAULT_ID;
        unlocked = true;
    }
}
