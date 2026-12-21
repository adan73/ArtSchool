package com.artschool.backend;

import com.artschool.backend.controller.*;
import com.artschool.backend.repository.UserRepository;
import com.artschool.backend.repository.SiteAccessRepository;
import jakarta.servlet.http.*;
import java.util.Set;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.*;
import org.springframework.web.servlet.config.annotation.*;

@Configuration
public class HostAccess implements WebMvcConfigurer, HandlerInterceptor {
    public static final String LOCAL = "http://localhost:5173";
    public static final String PRODUCTION = "https://artsstudio48.vercel.app";

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(LOCAL, PRODUCTION)
                .allowedMethods("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowCredentials(true);
    }

    private static final Set<Class<?>> EDITORS = Set.of(ArtClassController.class,
            ArtistsController.class, NewsController.class, EventsController.class);
    private final UserRepository users;

    private final SiteAccessRepository settings;

    public HostAccess(UserRepository users, SiteAccessRepository settings) {
        this.users = users;
        this.settings = settings;
    }

    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this);
    }

    @Override public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!(handler instanceof HandlerMethod method) || "OPTIONS".equals(request.getMethod())) return true;
        Class<?> type = method.getBeanType();
        if (type == MaintenanceController.class || type == AccountLinksController.class ||
                (type == AuthController.class && Set.of("login", "logout", "me").contains(method.getMethod().getName())))
            return true;

        if (type.getPackageName().equals(DashboardController.class.getPackageName())) {
            response.setHeader("Cache-Control", "private, no-store");
            if (settings.closed()) {
                var current = request.getSession(false);
                if (current != null && current.getAttribute("userId") instanceof Long userId
                        && users.findById(userId).map(user -> user.isHost()).orElse(false)) return true;
                response.setStatus(type == DashboardController.class ? (current == null ? 401 : 403) : 503);
                return false;
            }
        }
        boolean dashboard = method.getBeanType() == DashboardController.class;
        if (!dashboard && (!EDITORS.contains(method.getBeanType())
                || Set.of("GET","HEAD").contains(request.getMethod()))) return true;
        var session = request.getSession(false);
        if (session == null || !(session.getAttribute("userId") instanceof Long id)) {
            response.setStatus(401);
            return false;
        }
        if (!users.findById(id).map(user -> user.isHost()).orElse(false)) {
            response.setStatus(403);
            return false;
        }
        return true;
    }
}