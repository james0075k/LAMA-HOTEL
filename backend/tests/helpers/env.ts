// Test environment defaults (never used outside tests).
process.env.NODE_ENV = "test";
process.env.FRONTEND_URL ??= "http://localhost:3000";
process.env.JWT_ACCESS_SECRET ??= "test-access-secret-at-least-32-characters";
process.env.JWT_REFRESH_SECRET ??= "test-refresh-secret-at-least-32-characters";
process.env.TOTP_ENC_KEY ??= Buffer.alloc(32, 7).toString("base64");
process.env.ARGON2_MEMORY_KIB = "1024"; // fast hashing in tests only
process.env.COOKIE_PREFIX = "ylm_test";
process.env.STAFF_NOTIFY_EMAIL ??= "staff@yolmohotel.test";
// The app under test runs without Redis (memory cache/queue); Redis-specific code is tested separately when available (CI).
process.env.TEST_REDIS_URL ??= process.env.REDIS_URL ?? "";
delete process.env.REDIS_URL;
