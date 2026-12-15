package com.artschool.backend;

import com.artschool.backend.controller.AuthController;
import com.artschool.backend.service.BrowserLoginFilter;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class BrowserLoginTests {
    @Autowired AuthController auth;
    @Autowired BrowserLoginFilter filter;
    @Autowired JdbcTemplate db;

    private MockHttpServletRequest request(Cookie cookie) {
        var req = new MockHttpServletRequest("GET", "/api/auth/me");
        req.setCookies(cookie);
        return req;
    }

    @Test
    void restoresAcrossSessionsAndRevokesOnLogout() throws Exception {
        db.update("""
            insert into users(id,username,email,password_hash,is_host,created_at,updated_at)
            values(71,'reader','reader@test.org',?,false,current_timestamp,current_timestamp)
            """, new BCryptPasswordEncoder().encode("test-password"));
        var first = new MockHttpServletRequest("POST", "/api/auth/login");
        first.setSecure(true);
        var response = new MockHttpServletResponse();
        assertEquals(200, auth.login(new AuthController.LoginRequest("reader@test.org","test-password"),
                first, response).getStatusCode().value());
        Cookie token = response.getCookie("ARTSCHOOL_LOGIN");
        assertNotNull(token);
        assertTrue(token.isHttpOnly());
        assertTrue(token.getSecure());
        assertTrue(token.getMaxAge() > 0);
        assertNotEquals(token.getValue(), db.queryForObject(
                "select token_hash from browser_logins where user_id=71",String.class));
        first.getSession().invalidate();

        db.update("update browser_logins set expires_at=? where user_id=71",
                java.sql.Timestamp.from(java.time.Instant.now().plusSeconds(300)));
        var restored = request(token);
        var renewed = new MockHttpServletResponse();
        filter.doFilter(restored, renewed, new MockFilterChain());
        assertEquals(71L, restored.getSession(false).getAttribute("userId"));
        assertNotNull(renewed.getCookie(token.getName()));
        assertEquals(200, auth.me(restored).getStatusCode().value());

        var forged = request(new Cookie(token.getName(),"invalid"));
        filter.doFilter(forged, new MockHttpServletResponse(), new MockFilterChain());
        assertEquals(401, auth.me(forged).getStatusCode().value());

        var logout = new MockHttpServletResponse();
        auth.logout(request(token), logout);
        assertEquals(0,logout.getCookie(token.getName()).getMaxAge());
        filter.doFilter(restored, new MockHttpServletResponse(), new MockFilterChain());
        assertEquals(401, auth.me(restored).getStatusCode().value());
        var replay = request(token);
        filter.doFilter(replay, new MockHttpServletResponse(), new MockFilterChain());
        assertEquals(401, auth.me(replay).getStatusCode().value());
    }
}