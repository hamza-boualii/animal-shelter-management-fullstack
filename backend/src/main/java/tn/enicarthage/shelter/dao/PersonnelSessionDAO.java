package tn.enicarthage.shelter.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDateTime;

import tn.enicarthage.shelter.config.DatabaseConnection;
import tn.enicarthage.shelter.model.PersonnelSession;
import tn.enicarthage.shelter.security.SessionTokens;

public class PersonnelSessionDAO {

    public void create(int personnelId, String tokenHash) {
        try (Connection connection = DatabaseConnection.getConnection()) {
            create(connection, personnelId, tokenHash);
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors de la creation de la session.", e);
        }
    }

    public void create(Connection connection, int personnelId, String tokenHash)
            throws SQLException {
        String sql = "INSERT INTO personnel_session (personnel_id, token_hash, expires_at) "
                + "VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? HOUR))";

        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, personnelId);
            statement.setString(2, tokenHash);
            statement.setLong(3, SessionTokens.SESSION_TTL.toHours());
            statement.executeUpdate();
        }
    }

    public PersonnelSession findValidByTokenHash(String tokenHash) {
        String sql = "SELECT * FROM personnel_session "
                + "WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > UTC_TIMESTAMP()";

        try (Connection connection = DatabaseConnection.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setString(1, tokenHash);

            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) {
                    return mapper(result);
                }
            }
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors de la validation de la session.", e);
        }

        return null;
    }

    public boolean revokeByTokenHash(String tokenHash) {
        String sql = "UPDATE personnel_session SET revoked_at = UTC_TIMESTAMP() "
                + "WHERE token_hash = ? AND revoked_at IS NULL";

        try (Connection connection = DatabaseConnection.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setString(1, tokenHash);
            return statement.executeUpdate() > 0;
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors de la revocation de la session.", e);
        }
    }

    public int revokeAllForPersonnel(Connection connection, int personnelId)
            throws SQLException {
        String sql = "UPDATE personnel_session SET revoked_at = UTC_TIMESTAMP() "
                + "WHERE personnel_id = ? AND revoked_at IS NULL";

        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setInt(1, personnelId);
            return statement.executeUpdate();
        }
    }

    public int deleteExpiredOrRevoked() {
        try (Connection connection = DatabaseConnection.getConnection()) {
            return deleteExpiredOrRevoked(connection);
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors du nettoyage des sessions.", e);
        }
    }

    public int deleteExpiredOrRevoked(Connection connection) throws SQLException {
        String sql = "DELETE FROM personnel_session "
                + "WHERE expires_at <= UTC_TIMESTAMP() OR revoked_at IS NOT NULL";

        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            return statement.executeUpdate();
        }
    }

    private PersonnelSession mapper(ResultSet result) throws SQLException {
        PersonnelSession session = new PersonnelSession();
        session.setId(result.getLong("id"));
        session.setPersonnelId(result.getInt("personnel_id"));
        session.setTokenHash(result.getString("token_hash"));
        session.setCreatedAt(toLocalDateTime(result.getTimestamp("created_at")));
        session.setExpiresAt(toLocalDateTime(result.getTimestamp("expires_at")));
        session.setRevokedAt(toLocalDateTime(result.getTimestamp("revoked_at")));
        session.setLastUsedAt(toLocalDateTime(result.getTimestamp("last_used_at")));
        return session;
    }

    private LocalDateTime toLocalDateTime(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toLocalDateTime();
    }
}
