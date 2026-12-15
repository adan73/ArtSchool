package com.artschool.backend;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

// Hibernate adds grade on startup but does not relax an existing NOT NULL constraint.
@Component
public class ClassGradeMigration implements ApplicationRunner {
    private final JdbcTemplate db;

    public ClassGradeMigration(JdbcTemplate db) { this.db = db; }

    @Override
    public void run(ApplicationArguments args) {
        migrateLegacyGrades();
        makeStudentAgeOptional();
    }

    private void migrateLegacyGrades() {
        Integer legacy = db.queryForObject("""
            select count(*) from information_schema.columns
            where table_schema = current_schema and lower(table_name) = 'classes'
              and lower(column_name) = 'age_group'
            """, Integer.class);
        if (legacy == null || legacy == 0) return;
        // Only migrate explicit grades. Numeric age ranges are not school grades.
        db.update("""
            update classes set grade_group = trim(age_group)
            where grade_group is null and (lower(trim(age_group)) like 'grade %'
                or lower(trim(age_group)) like 'grades %' or lower(trim(age_group)) = 'all grades')
            """);
    }

    private void makeStudentAgeOptional() {
        Integer required = db.queryForObject("""
            select count(*) from information_schema.columns
            where table_schema = current_schema and lower(table_name) = 'class_requests'
              and lower(column_name) = 'age' and is_nullable = 'NO'
            """, Integer.class);
        if (required != null && required > 0)
            db.execute("alter table class_requests alter column age drop not null");
    }
}