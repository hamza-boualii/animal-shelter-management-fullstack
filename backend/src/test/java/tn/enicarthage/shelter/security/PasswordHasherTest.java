package tn.enicarthage.shelter.security;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import org.junit.jupiter.api.Test;

public class PasswordHasherTest {

    @Test
    void knownPbkdf2Sha256Vector() {
        byte[] derived = PasswordHasher.derive(
                "password".toCharArray(),
                "salt".getBytes(StandardCharsets.US_ASCII),
                1,
                32);

        assertEquals(
                "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b",
                HexFormat.of().formatHex(derived));
    }

    @Test
    void identicalPasswordsUseDifferentSalts() {
        char[] password = "CorrectHorseBatteryStaple".toCharArray();
        PasswordHasher.PasswordHash first = PasswordHasher.hash(password, 1_000);
        PasswordHasher.PasswordHash second = PasswordHasher.hash(password, 1_000);

        assertNotEquals(HexFormat.of().formatHex(first.salt()),
                HexFormat.of().formatHex(second.salt()));
        assertNotEquals(HexFormat.of().formatHex(first.hash()),
                HexFormat.of().formatHex(second.hash()));
    }

    @Test
    void correctPasswordIsAccepted() {
        char[] password = "CorrectHorseBatteryStaple".toCharArray();
        PasswordHasher.PasswordHash hash = PasswordHasher.hash(password, 1_000);

        assertTrue(PasswordHasher.verify(password, hash.algorithm(), hash.iterations(),
                hash.salt(), hash.hash()));
    }

    @Test
    void incorrectPasswordIsRejected() {
        PasswordHasher.PasswordHash hash = PasswordHasher.hash(
                "CorrectHorseBatteryStaple".toCharArray(), 1_000);

        assertFalse(PasswordHasher.verify("wrong-password".toCharArray(), hash.algorithm(),
                hash.iterations(), hash.salt(), hash.hash()));
    }

    @Test
    void tamperedSaltOrHashIsRejected() {
        PasswordHasher.PasswordHash hash = PasswordHasher.hash(
                "CorrectHorseBatteryStaple".toCharArray(), 1_000);

        byte[] tamperedSalt = hash.salt().clone();
        tamperedSalt[0] ^= 0x01;
        assertFalse(PasswordHasher.verify("CorrectHorseBatteryStaple".toCharArray(),
                hash.algorithm(), hash.iterations(), tamperedSalt, hash.hash()));

        byte[] tamperedHash = hash.hash().clone();
        tamperedHash[0] ^= 0x01;
        assertFalse(PasswordHasher.verify("CorrectHorseBatteryStaple".toCharArray(),
                hash.algorithm(), hash.iterations(), hash.salt(), tamperedHash));
    }

    @Test
    void missingOrIncompleteStoredCredentialIsRejected() {
        char[] password = "CorrectHorseBatteryStaple".toCharArray();
        PasswordHasher.PasswordHash hash = PasswordHasher.hash(password, 1_000);

        assertFalse(PasswordHasher.verify(password, null, hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, "", hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, "   ", hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, hash.algorithm(), hash.iterations(),
                null, hash.hash()));
        assertFalse(PasswordHasher.verify(password, hash.algorithm(), hash.iterations(),
                hash.salt(), null));
        assertFalse(PasswordHasher.verify(password, hash.algorithm(), 0,
                hash.salt(), hash.hash()));
    }

    @Test
    void algorithmNameMustMatchExactly() {
        char[] password = "CorrectHorseBatteryStaple".toCharArray();
        PasswordHasher.PasswordHash hash = PasswordHasher.hash(password, 1_000);

        assertFalse(PasswordHasher.verify(password, "pbkdf2withhmacsha256", hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, "PBKDF2WITHHMACSHA256", hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, "PBKDF2WithHmacSHA1", hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, "legacy-plaintext", hash.iterations(),
                hash.salt(), hash.hash()));
        assertFalse(PasswordHasher.verify(password, hash.algorithm() + " ", hash.iterations(),
                hash.salt(), hash.hash()));
    }

    @Test
    void constantTimeComparisonBehavesLikeEquality() {
        assertTrue(PasswordHasher.constantTimeEquals(
                new byte[] {1, 2, 3}, new byte[] {1, 2, 3}));
        assertFalse(PasswordHasher.constantTimeEquals(
                new byte[] {1, 2, 3}, new byte[] {1, 2, 4}));
        assertFalse(PasswordHasher.constantTimeEquals(
                new byte[] {1, 2, 3}, new byte[] {1, 2}));
    }

    @Test
    void passwordHashRecordDefensivelyCopiesArrays() {
        byte[] salt = new byte[] {1, 2, 3};
        byte[] hash = new byte[] {4, 5, 6};
        PasswordHasher.PasswordHash value = new PasswordHasher.PasswordHash(
                PasswordHasher.ALGORITHM, 1_000, salt, hash);

        salt[0] = 9;
        hash[0] = 9;

        assertArrayEquals(new byte[] {1, 2, 3}, value.salt());
        assertArrayEquals(new byte[] {4, 5, 6}, value.hash());
    }
}
