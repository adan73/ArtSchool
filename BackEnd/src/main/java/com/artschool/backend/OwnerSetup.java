package com.artschool.backend;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class OwnerSetup implements ApplicationRunner {
    private final JdbcTemplate db;
    private final String username;

    public OwnerSetup(JdbcTemplate db, @Value("${ARTSCHOOL_OWNER_USERNAME:}") String username) {
        this.db = db;
        this.username = username.strip();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // Older installations have a Hibernate-generated unique constraint on is_owner.
        var constraints = db.queryForList("""
            select c.constraint_name
            from information_schema.table_constraints c
            join information_schema.key_column_usage k
              on c.constraint_schema=k.constraint_schema and c.constraint_name=k.constraint_name
              and c.table_schema=k.table_schema and c.table_name=k.table_name
            where c.table_schema=current_schema and lower(c.table_name)='users'
              and c.constraint_type='UNIQUE'
            group by c.constraint_name
            having count(*)=1 and min(lower(k.column_name))='is_owner'
            """, String.class);
        for (String name : constraints) {
            db.execute("alter table users drop constraint if exists \"" + name.replace("\"", "\"\"") + "\"");
        }
        if (username.isEmpty() || !db.queryForList("select id from users where is_owner=true", Long.class).isEmpty()) return;
        var matches = db.queryForList("""
            select id from users where lower(username)=lower(?) and is_host=true
            and suspended is not true for update
            """,Long.class,username);
        if (matches.size()!=1) return;
        db.update("update users set is_owner=true where id=?",matches.get(0));
    }
}