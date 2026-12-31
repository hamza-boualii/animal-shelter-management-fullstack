package tn.enicarthage.shelter.security;

/**
 * Shared password-strength policy for personnel account provisioning and reset.
 */
public final class PasswordPolicy {

    public static final int MIN_LENGTH = 12;

    private PasswordPolicy() {
    }

    public static boolean isAcceptable(char[] password) {
        return password != null && password.length >= MIN_LENGTH;
    }

    public static void requireAcceptable(char[] password) {
        if (!isAcceptable(password)) {
            throw new IllegalArgumentException("Le mot de passe doit contenir au moins "
                    + MIN_LENGTH + " caracteres.");
        }
    }
}
