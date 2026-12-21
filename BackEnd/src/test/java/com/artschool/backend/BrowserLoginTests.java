package com.artschool.backend;

import com.artschool.backend.controller.AuthController;
import com.artschool.backend.service.BrowserLoginFilter;
import com.artschool.backend.controller.AccountController.PasswordChange;
import org.springframework.web.server.ResponseStatusException;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

@SpringBootTest
@Transactional
class BrowserLoginTests {
    @Autowired AuthController auth;
    @Autowired BrowserLoginFilter filter;
    @Autowired JdbcTemplate db;
    @Autowired jakarta.persistence.EntityManager entities;

    @Autowired org.springframework.web.context.WebApplicationContext context;

    @Test
    void deploymentProfilesUseTheRightLinksAndCookies() {
        for (boolean railway : new boolean[]{false, true}) {
            var env = new org.springframework.mock.env.MockEnvironment()
                    .withProperty("spring.config.location","file:./src/main/resources/application.properties");
            if (railway) env.setProperty("RAILWAY_ENVIRONMENT_NAME", "production");
            org.springframework.boot.context.config.ConfigDataEnvironmentPostProcessor.applyTo(env);
            assertEquals(railway ? HostAccess.PRODUCTION : HostAccess.LOCAL, env.getProperty("artschool.public-url"));
            assertEquals(String.valueOf(railway), env.getProperty("server.servlet.session.cookie.secure"));
        }
    }

    @Test
    void apiOriginsAndBrowserWrites() throws Exception {
        var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(context)
                .addFilters(filter).build();
        for (String origin : new String[]{HostAccess.LOCAL, HostAccess.PRODUCTION}) {
            for (String route : new String[]{"POST /api/auth/login", "POST /api/auth/register",
                    "PUT /api/maintenance", "PATCH /api/classes/1/requests/2/status", "GET /api/classes",
                    "GET /api/Artists", "GET /api/news", "GET /api/events", "GET /api/shop",
                    "GET /api/exhibitions", "GET /api/account/registrations", "PUT /api/home",
                    "GET /api/host/users", "POST /api/student-artworks", "GET /api/translations/ar"}) {
                String[] parts = route.split(" ");
                var res = mvc.perform(options(parts[1]).header("Origin",origin)
                        .header("Access-Control-Request-Method",parts[0])
                        .header("Access-Control-Request-Headers","Content-Type")).andReturn().getResponse();
                assertEquals(200,res.getStatus(),route);
                assertEquals(origin,res.getHeader("Access-Control-Allow-Origin"),route);
                assertEquals("true",res.getHeader("Access-Control-Allow-Credentials"),route);
            }
            var res = mvc.perform(post("/api/auth/login").header("Origin",origin)
                    .contentType("application/json").content("{}")).andReturn().getResponse();
            assertEquals(401,res.getStatus());
            assertEquals(origin,res.getHeader("Access-Control-Allow-Origin"));
            assertTrue(res.getHeader("Cache-Control").contains("no-store"));
        }
        assertEquals(403,mvc.perform(options("/api/auth/login").header("Origin","https://untrusted.invalid")
                .header("Access-Control-Request-Method","POST")).andReturn().getResponse().getStatus());
        assertEquals(403,mvc.perform(post("/api/auth/logout")).andReturn().getResponse().getStatus());
        assertEquals(403,mvc.perform(post("/api/auth/logout").header("Origin","https://untrusted.invalid"))
                .andReturn().getResponse().getStatus());
    }

    @Autowired com.artschool.backend.controller.AccountController accounts;

    @Test
    void passwordChangeProtectsCurrentAccountAndRotatesLogin() throws Exception {
        var encoder = new BCryptPasswordEncoder();
        db.update("""
            insert into users(id,username,email,password_hash,is_host,created_at,updated_at,reset_digest)
            values(72,'painter','paint@test.org',?,false,current_timestamp,current_timestamp,'old-link')
            """, encoder.encode("old-password"));
        var req = new MockHttpServletRequest("PUT", "/api/account/password");
        var res = new MockHttpServletResponse();
        var change = new PasswordChange("old-password", "new-password");
        assertEquals(401, assertThrows(ResponseStatusException.class,
                () -> accounts.changePassword(req,res,change)).getStatusCode().value());
        auth.login(new AuthController.LoginRequest("paint@test.org","old-password"),req,res);
        var previous = res.getCookie("ARTSCHOOL_LOGIN");
        var rotated = new MockHttpServletResponse();
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> accounts.changePassword(
                req,rotated,new PasswordChange("wrong","new-password"))).getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class, () -> accounts.changePassword(
                req,rotated,new PasswordChange("old-password","short"))).getStatusCode().value());
        accounts.changePassword(req,rotated,change);
        assertNull(db.queryForObject("select reset_digest from users where id=72",String.class));
        var oldLogin = request(previous);
        filter.doFilter(oldLogin,new MockHttpServletResponse(),new MockFilterChain());
        assertNull(oldLogin.getSession(false));
        var newLogin = request(rotated.getCookie("ARTSCHOOL_LOGIN"));
        filter.doFilter(newLogin,new MockHttpServletResponse(),new MockFilterChain());
        assertEquals(72L,newLogin.getSession(false).getAttribute("userId"));
        // Simulate a fresh HTTP request after the JDBC update, without the first login cached User.
        entities.clear();
        assertEquals(401,auth.login(new AuthController.LoginRequest("paint@test.org","old-password"),req,res).getStatusCode().value());
        assertEquals(200,auth.login(new AuthController.LoginRequest("paint@test.org","new-password"),req,res).getStatusCode().value());
    }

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
        assertEquals("Lax", token.getAttribute("SameSite"));
        assertEquals("/api", token.getPath());
        assertNull(token.getDomain());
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