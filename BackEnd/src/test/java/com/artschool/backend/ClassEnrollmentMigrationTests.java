package com.artschool.backend;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import static org.junit.jupiter.api.Assertions.*;

class ClassEnrollmentMigrationTests {
    @Test
    void preservesExistingRegistrationAndAllowsAnother() {
        var db = new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:legacy;MODE=PostgreSQL;DB_CLOSE_DELAY=-1"));
        db.execute("create table users(id bigint primary key)");
        db.execute("create table classes(id bigint primary key)");
        db.execute("create table class_requests(id bigint primary key, account_id bigint, class_id bigint, status varchar(20))");
        db.execute("create table class_students(class_id integer, user_id integer, constraint unique_class_student unique(class_id,user_id))");
        db.update("insert into class_students values(1,2)");
        db.update("insert into class_requests values(3,2,1,'ACCEPTED'),(4,2,1,'PENDING')");
        var migration = new ClassEnrollmentMigration(db);
        migration.run(null);
        assertEquals(3L, db.queryForObject("select request_id from class_students",Long.class));
        db.update("insert into class_students values(1,2,4)");
        migration.run(null);
        db.update("delete from class_requests where id=3");
        assertEquals(4L,db.queryForObject("select request_id from class_students",Long.class));
    }
}