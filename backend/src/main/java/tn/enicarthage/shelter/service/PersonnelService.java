package tn.enicarthage.shelter.service;

import java.sql.Connection;
import java.sql.SQLException;
import java.time.Instant;

import tn.enicarthage.shelter.config.DatabaseConnection;
import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.dao.PersonnelSessionDAO;
import tn.enicarthage.shelter.dto.LoginRequest;
import tn.enicarthage.shelter.dto.LoginResponse;
import tn.enicarthage.shelter.dto.PersonnelLoginResponse;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.model.PersonnelSession;
import tn.enicarthage.shelter.security.PasswordHasher;
import tn.enicarthage.shelter.security.PasswordPolicy;
import tn.enicarthage.shelter.security.SessionTokens;
import tn.enicarthage.shelter.util.ValidationUtil;

public class PersonnelService {

    private static final String AUTH_ERROR = "Nom d'utilisateur ou mot de passe incorrect.";
    private static final String SESSION_ERROR = "Authentification requise.";
    private static final String AUTH_UNAVAILABLE =
            "Service d'authentification du personnel temporairement indisponible.";
    private static final String RESET_UNAVAILABLE =
            "Reinitialisation du mot de passe personnel temporairement indisponible.";

    private final PersonnelDAO personnelDAO;
    private final PersonnelSessionDAO sessionDAO;
    private final ConnectionFactory connectionFactory;

    public PersonnelService() {
        this(new PersonnelDAO(), new PersonnelSessionDAO(), DatabaseConnection::getConnection);
    }

    PersonnelService(PersonnelDAO personnelDAO, PersonnelSessionDAO sessionDAO) {
        this(personnelDAO, sessionDAO, DatabaseConnection::getConnection);
    }

    PersonnelService(PersonnelDAO personnelDAO, PersonnelSessionDAO sessionDAO,
            ConnectionFactory connectionFactory) {
        this.personnelDAO = personnelDAO;
        this.sessionDAO = sessionDAO;
        this.connectionFactory = connectionFactory;
    }

    public PersonnelLoginResponse authenticate(LoginRequest request) {
        ValidationUtil.requireText(request.getIdentifiant(), "Le nom d'utilisateur est obligatoire.");
        ValidationUtil.requireText(request.getMotDePasse(), "Le mot de passe est obligatoire.");

        char[] password = request.getMotDePasse().toCharArray();
        Connection connection = null;
        boolean originalAutoCommit = true;
        try {
            connection = connectionFactory.getConnection();
            originalAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                // Lock the credential row for the whole verification and session
                // issuance so a concurrent password reset is serialized with login.
                Personnel personnel = personnelDAO.findByLoginForUpdate(
                        connection, request.getIdentifiant());
                if (personnel == null) {
                    PasswordHasher.consume(password);
                    throw new SecurityException(AUTH_ERROR);
                }

                boolean valide = PasswordHasher.verify(
                        password,
                        personnel.getMotDePasseAlgo(),
                        personnel.getMotDePasseIterations(),
                        personnel.getMotDePasseSalt(),
                        personnel.getMotDePasseHash()
                );
                if (!valide) {
                    throw new SecurityException(AUTH_ERROR);
                }

                sessionDAO.deleteExpiredOrRevoked(connection);

                String token = SessionTokens.generate();
                sessionDAO.create(connection, personnel.getId(), SessionTokens.hash(token));
                connection.commit();

                return new PersonnelLoginResponse(
                        personnel.getId(),
                        "PERSONNEL",
                        personnel.getUsername(),
                        personnel.getEmail(),
                        null,
                        token,
                        SessionTokens.expiryFrom(Instant.now()).toString()
                );
            } catch (SecurityException e) {
                rollbackQuietly(connection);
                throw e;
            } catch (SQLException | RuntimeException e) {
                rollbackQuietly(connection);
                throw new IllegalStateException(AUTH_UNAVAILABLE, e);
            } finally {
                try {
                    connection.setAutoCommit(originalAutoCommit);
                } catch (SQLException ignored) {
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(AUTH_UNAVAILABLE, e);
        } finally {
            if (connection != null) {
                try {
                    connection.close();
                } catch (SQLException ignored) {
                }
            }
            java.util.Arrays.fill(password, '\0');
        }
    }

    public int resetPasswordById(int personnelId, char[] newPassword) {
        if (personnelId <= 0) {
            throw new IllegalArgumentException("Identifiant du personnel invalide.");
        }
        return resetPassword(connection -> personnelDAO.findByIdForUpdate(connection, personnelId),
                newPassword);
    }

    public int resetPasswordByUsername(String username, char[] newPassword) {
        ValidationUtil.requireText(username, "Le nom d'utilisateur est obligatoire.");
        String value = username.trim();
        return resetPassword(connection -> personnelDAO.findByUsernameForUpdate(connection, value),
                newPassword);
    }

    public int resetPasswordByEmail(String email, char[] newPassword) {
        ValidationUtil.requireText(email, "L'email est obligatoire.");
        String value = email.trim();
        return resetPassword(connection -> personnelDAO.findByEmailForUpdate(connection, value),
                newPassword);
    }

    private int resetPassword(AccountLookup accountLookup, char[] newPassword) {
        PasswordPolicy.requireAcceptable(newPassword);

        PasswordHasher.PasswordHash hash = PasswordHasher.hash(newPassword);
        Connection connection = null;
        boolean originalAutoCommit = true;

        try {
            connection = connectionFactory.getConnection();
            originalAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                Personnel personnel = accountLookup.find(connection);
                if (personnel == null) {
                    throw new IllegalArgumentException("Compte personnel introuvable.");
                }

                personnelDAO.updatePasswordHash(connection, personnel.getId(), hash);
                sessionDAO.revokeAllForPersonnel(connection, personnel.getId());
                connection.commit();
                return personnel.getId();
            } catch (RuntimeException | SQLException e) {
                rollbackQuietly(connection);
                if (e instanceof IllegalArgumentException) {
                    throw (IllegalArgumentException) e;
                }
                throw new IllegalStateException(RESET_UNAVAILABLE, e);
            } finally {
                try {
                    connection.setAutoCommit(originalAutoCommit);
                } catch (SQLException ignored) {
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(RESET_UNAVAILABLE, e);
        } finally {
            if (connection != null) {
                try {
                    connection.close();
                } catch (SQLException ignored) {
                }
            }
        }
    }

    public void logout(String token) {
        if (token == null || token.isBlank()) {
            throw new SecurityException(SESSION_ERROR);
        }
        sessionDAO.deleteExpiredOrRevoked();
        sessionDAO.revokeByTokenHash(SessionTokens.hash(token));
    }

    public Personnel validateSession(String token) {
        if (token == null || token.isBlank()) {
            throw new SecurityException(SESSION_ERROR);
        }

        PersonnelSession session = sessionDAO.findValidByTokenHash(SessionTokens.hash(token));
        if (session == null) {
            throw new SecurityException(SESSION_ERROR);
        }

        Personnel personnel = personnelDAO.findById(session.getPersonnelId());
        if (personnel == null) {
            throw new SecurityException(SESSION_ERROR);
        }
        return personnel;
    }

    public LoginResponse currentPersonnel(String token) {
        Personnel personnel = validateSession(token);
        return new LoginResponse(
                personnel.getId(),
                "PERSONNEL",
                personnel.getUsername(),
                personnel.getEmail(),
                null
        );
    }

    private static void rollbackQuietly(Connection connection) {
        try {
            connection.rollback();
        } catch (SQLException ignored) {
        }
    }

    @FunctionalInterface
    interface ConnectionFactory {
        Connection getConnection() throws SQLException;
    }

    @FunctionalInterface
    private interface AccountLookup {
        Personnel find(Connection connection) throws SQLException;
    }
}
