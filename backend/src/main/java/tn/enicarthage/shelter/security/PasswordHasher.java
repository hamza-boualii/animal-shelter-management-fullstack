package tn.enicarthage.shelter.security;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.security.spec.InvalidKeySpecException;
import java.util.Arrays;
import java.util.Base64;

import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * PBKDF2-HMAC-SHA256 password hashing.
 *
 * <p>The algorithm name, iteration count, salt, and derived key are stored per
 * account so the work factor can be raised later without invalidating existing
 * hashes.</p>
 */
public final class PasswordHasher {

    public static final String ALGORITHM = "PBKDF2WithHmacSHA256";
    public static final int DEFAULT_ITERATIONS = 600_000;
    public static final int MIN_ITERATIONS = 100_000;
    public static final int SALT_BYTES = 16;
    public static final int KEY_BYTES = 32;

    private static final String ITERATIONS_ENV = "SHELTER_PBKDF2_ITERATIONS";
    private static final String ITERATIONS_PROPERTY = "shelter.pbkdf2.iterations";
    private static final byte[] DUMMY_SALT = new byte[SALT_BYTES];
    private static final SecureRandom RANDOM = new SecureRandom();

    static {
        // A fixed, non-secret salt used only to equalize unknown-user timing.
        RANDOM.nextBytes(DUMMY_SALT);
    }

    private PasswordHasher() {
    }

    public static PasswordHash hash(char[] password) {
        return hash(password, iterations());
    }

    public static PasswordHash hash(char[] password, int iterations) {
        if (password == null) {
            throw new IllegalArgumentException("Le mot de passe est obligatoire.");
        }
        byte[] salt = new byte[SALT_BYTES];
        RANDOM.nextBytes(salt);
        byte[] derived = derive(password, salt, iterations, KEY_BYTES);
        return new PasswordHash(ALGORITHM, iterations, salt, derived);
    }

    public static boolean verify(char[] password, String algorithm, int iterations,
            byte[] salt, byte[] expectedHash) {
        if (password == null || algorithm == null || salt == null || expectedHash == null) {
            return false;
        }
        if (!ALGORITHM.equals(algorithm)
                || iterations < MIN_ITERATIONS
                || salt.length != SALT_BYTES
                || expectedHash.length != KEY_BYTES) {
            return false;
        }
        byte[] derived = derive(password, salt, iterations, KEY_BYTES);
        return constantTimeEquals(derived, expectedHash);
    }

    /**
     * Performs a real PBKDF2 derivation for an unknown user so the response
     * timing does not reveal whether the account exists.
     */
    public static void consume(char[] password) {
        if (password == null) {
            return;
        }
        derive(password, DUMMY_SALT, iterations(), KEY_BYTES);
    }

    public static byte[] derive(char[] password, byte[] salt, int iterations, int keyBytes) {
        if (password == null) {
            throw new IllegalArgumentException("Le mot de passe est obligatoire.");
        }
        if (salt == null || salt.length == 0) {
            throw new IllegalArgumentException("Le sel est obligatoire.");
        }
        if (iterations <= 0 || keyBytes <= 0) {
            throw new IllegalArgumentException("Parametres de derivation invalides.");
        }

        PBEKeySpec spec = new PBEKeySpec(password, salt, iterations, keyBytes * 8);
        try {
            SecretKeyFactory factory = SecretKeyFactory.getInstance(ALGORITHM);
            return factory.generateSecret(spec).getEncoded();
        } catch (NoSuchAlgorithmException | InvalidKeySpecException e) {
            throw new IllegalStateException("Algorithme de hachage indisponible.", e);
        } finally {
            spec.clearPassword();
        }
    }

    public static boolean constantTimeEquals(byte[] left, byte[] right) {
        if (left == null || right == null) {
            return false;
        }
        return MessageDigest.isEqual(left, right);
    }

    public static int iterations() {
        String value = System.getenv(ITERATIONS_ENV);
        if (value == null || value.isBlank()) {
            value = System.getProperty(ITERATIONS_PROPERTY);
        }
        if (value == null || value.isBlank()) {
            return DEFAULT_ITERATIONS;
        }
        try {
            int parsed = Integer.parseInt(value.trim());
            return parsed >= MIN_ITERATIONS ? parsed : DEFAULT_ITERATIONS;
        } catch (NumberFormatException e) {
            return DEFAULT_ITERATIONS;
        }
    }

    public static String encode(byte[] value) {
        return value == null ? null : Base64.getEncoder().encodeToString(value);
    }

    public static byte[] decode(String value) {
        return value == null ? null : Base64.getDecoder().decode(value);
    }

    public record PasswordHash(String algorithm, int iterations, byte[] salt, byte[] hash) {

        public PasswordHash {
            algorithm = algorithm == null || algorithm.isBlank() ? ALGORITHM : algorithm;
            salt = salt == null ? new byte[0] : Arrays.copyOf(salt, salt.length);
            hash = hash == null ? new byte[0] : Arrays.copyOf(hash, hash.length);
        }
    }
}
