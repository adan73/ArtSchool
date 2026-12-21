package com.artschool.backend.service;

import com.artschool.backend.HostAccess;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import java.io.IOException;

@Component
public class BrowserLoginFilter extends OncePerRequestFilter {
    private final BrowserLogins logins;

    public BrowserLoginFilter(BrowserLogins logins) { this.logins = logins; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith(request.getContextPath() + "/api/")
                || "OPTIONS".equals(request.getMethod());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws IOException, ServletException {
        response.setHeader("Cache-Control", "private, no-store");
        // Browser writes must originate from a trusted UI, including multipart forms and login.
        String origin = request.getHeader("Origin");
        if (!"GET".equals(request.getMethod()) && !"HEAD".equals(request.getMethod())
                && !HostAccess.LOCAL.equals(origin) && !HostAccess.PRODUCTION.equals(origin)) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        Long id = logins.lookup(request, response);
        HttpSession session = request.getSession(false);
        if (session != null && !java.util.Objects.equals(id, session.getAttribute("userId"))) {
            session.invalidate();
            session = null;
        }
        if (id != null && session == null) {
            request.getSession(true).setAttribute("userId", id);
        }
        chain.doFilter(request, response);
    }
}