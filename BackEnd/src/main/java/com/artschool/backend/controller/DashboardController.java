package com.artschool.backend.controller;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
public class DashboardController {
    private final JdbcTemplate db;
    public DashboardController(JdbcTemplate db) { this.db = db; }
    public record Summary(long classes, long enrolled, long available, long pending) {}

    @GetMapping("/api/host/summary")
    public Summary summary() {
        return db.queryForObject("""
            select count(*), coalesce(sum(enrolled_students),0),
                   coalesce(sum(greatest(max_students - enrolled_students,0)),0),
                   (select count(*) from class_requests where status='PENDING')
            from classes
            """, (r,i) -> new Summary(r.getLong(1), r.getLong(2), r.getLong(3), r.getLong(4)));
    }
}