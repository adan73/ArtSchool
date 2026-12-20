package com.artschool.backend.service;

import java.security.*;
import java.util.*;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@Service
@EnableAsync
public class AccountMail {
    private final JavaMailSender mail;
    private final JdbcTemplate db;
    private final String origin;
    private final String from;
    private final SecureRandom random = new SecureRandom();

    public AccountMail(JavaMailSender mail, JdbcTemplate db,
            @Value("${artschool.public-url:http://localhost:5173}") String origin,
            @Value("${artschool.mail.from}") String from) {
        this.db = db;
        this.mail = mail;
        this.origin = origin.replaceAll("/+$", "");
        this.from = from;
    }

    private String digest(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }

    @Async
    public void queue(String email, boolean reset) {
        if (email == null || !email.matches("[^\\s@,;<>]+@[^\\s@,;<>]+")) return;
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        String field = reset ? "reset" : "verify";
        long now = System.currentTimeMillis();
        String hash = digest(token);
        int changed = db.update("update users set " + field + "_digest=?, " + field
                + "_until=? where lower(email)=lower(?) and (" + field + "_until is null or "
                + field + "_until<=?)" + (reset ? "" : " and email_verified is not true"),
                hash, now + 1800000, email, now + 1740000);
        if (changed != 1) return;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        String action = reset ? "Reset your password" : "Verify your email";
        message.setSubject("48 Art Center | " + action);
        message.setText(action + " within 30 minutes:\n" + origin + "/" + field + "#" + token
                + "\n\nIf you did not request this, ignore this message.");
        try {
            mail.send(message);
        } catch (MailException ex) {
            db.update("update users set " + field + "_until=null, " + field + "_digest=null where "
                    + field + "_digest=?", hash);
            org.slf4j.LoggerFactory.getLogger(AccountMail.class).warn("Account email delivery failed");
        }
    }

    @Transactional
    public boolean consume(String token, boolean reset, String password) {
        if (token == null || !token.matches("[a-f0-9]{64}")) return false;
        String hash = digest(token);
        long now = System.currentTimeMillis();
        if (!reset) return db.update("""
            update users set email_verified=true, verify_digest=null, verify_until=null
            where verify_digest=? and verify_until>?
            """,hash,now)==1;
        if (password == null || password.length()<8 || password.getBytes(StandardCharsets.UTF_8).length>72)
            return false;
        var ids = db.queryForList("select id from users where reset_digest=? and reset_until>? for update",
                Long.class, hash, now);
        if (ids.size()!=1) return false;
        db.update("""
            update users set password_hash=?, email_verified=true, reset_digest=null,
            reset_until=null, verify_digest=null, verify_until=null where id=?
            """,new BCryptPasswordEncoder().encode(password), ids.get(0));
        db.update("delete from browser_logins where user_id=?", ids.get(0));
        return true;
    }
}