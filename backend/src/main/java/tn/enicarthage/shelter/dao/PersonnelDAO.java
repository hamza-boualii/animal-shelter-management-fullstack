package tn.enicarthage.shelter.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import tn.enicarthage.shelter.config.DatabaseConnection;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.security.PasswordHasher;

public class PersonnelDAO {

    public Personnel findById(int id) {
        String sql = "SELECT * FROM personnel WHERE id = ?";

        try (Connection connection = DatabaseConnection.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setInt(1, id);

            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) {
                    return mapper(result);
                }
            }
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors de la recherche du personnel.", e);
        }

        return null;
    }

    public Personnel findByUsername(String username) {
        String sql = "SELECT * FROM personnel WHERE username = ? OR email = ?";

        try (Connection connection = DatabaseConnection.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setString(1, username);
            statement.setString(2, username);

            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) {
                    return mapper(result);
                }
            }
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors de la recherche du personnel.", e);
        }

        return null;
    }

    public void create(Personnel personnel, PasswordHasher.PasswordHash passwordHash) {
        String sql = "INSERT INTO personnel "
                + "(username, email, mot_de_passe_algo, mot_de_passe_iterations, "
                + "mot_de_passe_salt, mot_de_passe_hash) VALUES (?, ?, ?, ?, ?, ?)";

        try (Connection connection = DatabaseConnection.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {

            statement.setString(1, personnel.getUsername());
            statement.setString(2, personnel.getEmail());
            statement.setString(3, passwordHash.algorithm());
            statement.setInt(4, passwordHash.iterations());
            statement.setBytes(5, passwordHash.salt());
            statement.setBytes(6, passwordHash.hash());
            statement.executeUpdate();

            try (ResultSet keys = statement.getGeneratedKeys()) {
                if (keys.next()) {
                    personnel.setId(keys.getInt(1));
                }
            }
        } catch (SQLException e) {
            throw new RuntimeException("Erreur lors de la creation du personnel.", e);
        }
    }

    private Personnel mapper(ResultSet result) throws SQLException {
        Personnel personnel = new Personnel();
        personnel.setId(result.getInt("id"));
        personnel.setUsername(result.getString("username"));
        personnel.setEmail(result.getString("email"));
        personnel.setMotDePasseAlgo(result.getString("mot_de_passe_algo"));
        personnel.setMotDePasseIterations(result.getInt("mot_de_passe_iterations"));
        personnel.setMotDePasseSalt(result.getBytes("mot_de_passe_salt"));
        personnel.setMotDePasseHash(result.getBytes("mot_de_passe_hash"));
        return personnel;
    }
}
