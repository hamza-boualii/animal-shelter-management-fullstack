package tn.enicarthage.shelter.service;

import java.time.Instant;

import tn.enicarthage.shelter.dao.PersonnelDAO;
import tn.enicarthage.shelter.dao.PersonnelSessionDAO;
import tn.enicarthage.shelter.dto.LoginRequest;
import tn.enicarthage.shelter.dto.LoginResponse;
import tn.enicarthage.shelter.dto.PersonnelLoginResponse;
import tn.enicarthage.shelter.model.Personnel;
import tn.enicarthage.shelter.model.PersonnelSession;
import tn.enicarthage.shelter.security.PasswordHasher;
import tn.enicarthage.shelter.security.SessionTokens;
import tn.enicarthage.shelter.util.ValidationUtil;

public class PersonnelService {

    private static final String AUTH_ERROR = "Nom d'utilisateur ou mot de passe incorrect.";
    private static final String SESSION_ERROR = "Authentification requise.";

    private final PersonnelDAO personnelDAO;
    private final PersonnelSessionDAO sessionDAO;

    public PersonnelService() {
        this.personnelDAO = new PersonnelDAO();
        this.sessionDAO = new PersonnelSessionDAO();
    }

    PersonnelService(PersonnelDAO personnelDAO, PersonnelSessionDAO sessionDAO) {
        this.personnelDAO = personnelDAO;
        this.sessionDAO = sessionDAO;
    }

    public PersonnelLoginResponse authenticate(LoginRequest request) {
        ValidationUtil.requireText(request.getIdentifiant(), "Le nom d'utilisateur est obligatoire.");
        ValidationUtil.requireText(request.getMotDePasse(), "Le mot de passe est obligatoire.");

        char[] password = request.getMotDePasse().toCharArray();
        try {
            Personnel personnel = personnelDAO.findByUsername(request.getIdentifiant());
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

            sessionDAO.deleteExpiredOrRevoked();

            String token = SessionTokens.generate();
            sessionDAO.create(personnel.getId(), SessionTokens.hash(token));

            return new PersonnelLoginResponse(
                    personnel.getId(),
                    "PERSONNEL",
                    personnel.getUsername(),
                    personnel.getEmail(),
                    null,
                    token,
                    SessionTokens.expiryFrom(Instant.now()).toString()
            );
        } finally {
            java.util.Arrays.fill(password, '\0');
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
}
