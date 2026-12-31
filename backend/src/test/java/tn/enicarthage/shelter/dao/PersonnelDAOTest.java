package tn.enicarthage.shelter.dao;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;

import tn.enicarthage.shelter.model.Personnel;

public class PersonnelDAOTest {

    @Test
    void legacySchemaWithoutPbkdf2ColumnsFailsWithSafeServiceMessage() {
        AtomicReference<String> sql = new AtomicReference<>();
        PersonnelDAO dao = daoWithRow(
                Map.of("id", 5, "username", "agent", "email", "agent@shelter.tn"),
                Set.of("mot_de_passe_algo", "mot_de_passe_iterations",
                        "mot_de_passe_salt", "mot_de_passe_hash"),
                sql);

        IllegalStateException error = assertThrows(IllegalStateException.class,
                () -> dao.findByUsername("agent"));

        assertEquals("Service d'authentification du personnel temporairement indisponible.",
                error.getMessage());
        assertTrue(error.getCause() instanceof SQLException);
        assertFalse(error.getMessage().contains("mot_de_passe"));
        assertTrue(sql.get().contains("mot_de_passe_hash"));
        assertFalse(sql.get().contains("SELECT *"));
    }

    @Test
    void partiallyMigratedSchemaMapsMissingCredentialFieldsAsUnusable() {
        java.util.HashMap<String, Object> row = new java.util.HashMap<>();
        row.put("id", 9);
        row.put("username", "agent");
        row.put("email", "agent@shelter.tn");
        row.put("mot_de_passe_algo", null);
        row.put("mot_de_passe_iterations", 0);
        row.put("mot_de_passe_salt", null);
        row.put("mot_de_passe_hash", null);
        PersonnelDAO dao = daoWithRow(row, Set.of(), new AtomicReference<>());

        Personnel personnel = dao.findByUsername("agent");

        assertEquals(9, personnel.getId());
        assertEquals("agent", personnel.getUsername());
        assertNull(personnel.getMotDePasseAlgo());
        assertEquals(0, personnel.getMotDePasseIterations());
        assertNull(personnel.getMotDePasseSalt());
        assertNull(personnel.getMotDePasseHash());
    }

    private static PersonnelDAO daoWithRow(Map<String, Object> row,
            Set<String> missingColumns, AtomicReference<String> sql) {
        PersonnelDAO.ConnectionFactory factory = () -> connection(row, missingColumns, sql);
        return new PersonnelDAO(factory);
    }

    private static Connection connection(Map<String, Object> row,
            Set<String> missingColumns, AtomicReference<String> sql) {
        return (Connection) Proxy.newProxyInstance(
                Connection.class.getClassLoader(),
                new Class<?>[] {Connection.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "prepareStatement" -> {
                        sql.set((String) args[0]);
                        yield preparedStatement(row, missingColumns);
                    }
                    case "close" -> null;
                    case "toString" -> "FakeConnection";
                    default -> throw new UnsupportedOperationException(method.getName());
                });
    }

    private static PreparedStatement preparedStatement(Map<String, Object> row,
            Set<String> missingColumns) {
        AtomicBoolean first = new AtomicBoolean(true);
        return (PreparedStatement) Proxy.newProxyInstance(
                PreparedStatement.class.getClassLoader(),
                new Class<?>[] {PreparedStatement.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "setInt", "setString", "setBytes", "close" -> null;
                    case "executeQuery" -> resultSet(row, missingColumns, first);
                    default -> throw new UnsupportedOperationException(method.getName());
                });
    }

    private static ResultSet resultSet(Map<String, Object> row,
            Set<String> missingColumns, AtomicBoolean first) {
        return (ResultSet) Proxy.newProxyInstance(
                ResultSet.class.getClassLoader(),
                new Class<?>[] {ResultSet.class},
                (proxy, method, args) -> switch (method.getName()) {
                    case "next" -> first.getAndSet(false);
                    case "close" -> null;
                    case "getInt" -> read(row, missingColumns, (String) args[0], Integer.class, 0);
                    case "getString" -> read(row, missingColumns, (String) args[0], String.class, null);
                    case "getBytes" -> read(row, missingColumns, (String) args[0], byte[].class, null);
                    default -> throw new UnsupportedOperationException(method.getName());
                });
    }

    private static Object read(Map<String, Object> row, Set<String> missingColumns,
            String column, Class<?> type, Object fallback) throws SQLException {
        if (missingColumns.contains(column)) {
            throw new SQLException("Column not found: " + column);
        }
        Object value = row.get(column);
        if (value == null) {
            return fallback;
        }
        return type.cast(value);
    }
}
