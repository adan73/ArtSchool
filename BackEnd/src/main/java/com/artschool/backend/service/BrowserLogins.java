package com.artschool.backend.service;

import jakarta.servlet.http.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.WebUtils;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.sql.Timestamp;
import java.time.*;
import java.util.HexFormat;

@Service
public class BrowserLogins {
    private static final String NAME = "ARTSCHOOL_LOGIN";
    private static final Duration LIFETIME = Duration.ofDays(400);
    private final SecureRandom random = new SecureRandom();
    private final JdbcTemplate db;

    private final boolean secureCookies;

    public BrowserLogins(JdbcTemplate db,
            @Value("${server.servlet.session.cookie.secure:false}") boolean secureCookies) {
        this.db = db;
        this.secureCookies = secureCookies;
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.US_ASCII)));
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }

    private void cookie(HttpServletRequest request, HttpServletResponse response, String token) {
        Cookie value = new Cookie(NAME, token);
        value.setPath(request.getContextPath() + "/api");
        value.setHttpOnly(true);
        value.setSecure(secureCookies || request.isSecure());
        value.setAttribute("SameSite", "Lax");
        value.setMaxAge(token.isEmpty() ? 0 : (int) LIFETIME.toSeconds());
        response.addCookie(value);
    }

    private void revoke(HttpServletRequest request) {
        Cookie previous = WebUtils.getCookie(request, NAME);
        if (previous != null)
            db.update("delete from browser_logins where token_hash = ?", hash(previous.getValue()));
    }

    @Transactional
    public void issue(long userId, HttpServletRequest request, HttpServletResponse response) {
        if (db.queryForList("select id from users where id=? and suspended is not true for update", Long.class, userId).isEmpty())
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN);
        revoke(request);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        db.update("delete from browser_logins where expires_at <= current_timestamp");
        db.update("insert into browser_logins(token_hash,user_id,expires_at) values(?,?,?)",
                hash(token), userId, Timestamp.from(Instant.now().plus(LIFETIME)));
        cookie(request, response, token);
    }

    public void logout(HttpServletRequest request, HttpServletResponse response) {
        revoke(request);
        cookie(request, response, "");
    }

    @Transactional
    public Long lookup(HttpServletRequest request, HttpServletResponse response) {
        Cookie login = WebUtils.getCookie(request, NAME);
        if (login == null) return null;
        String token = login.getValue();
        String digest = hash(token);
        // Validate on each request so a revoked login cannot survive in another servlet session.
        return db.query("select user_id, expires_at from browser_logins where token_hash=? and expires_at > current_timestamp and exists (select 1 from users u where u.id=browser_logins.user_id and u.suspended is not true)",
                rs -> {
                    if (!rs.next()) return null;
                    Instant expiry = rs.getTimestamp(2).toInstant();
                    Instant next = Instant.now().plus(LIFETIME);
                    if (expiry.isBefore(next.minus(Duration.ofDays(1)))) {
                        int changed = db.update("update browser_logins set expires_at=? where token_hash=?",
                                Timestamp.from(next), digest);
                        if (changed == 0) return null;
                        cookie(request, response, token);
                    }
                    return rs.getLong(1);
                }, digest);
    }
}