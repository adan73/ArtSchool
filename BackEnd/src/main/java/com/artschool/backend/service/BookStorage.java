package com.artschool.backend.service;

import com.artschool.backend.repository.ExhibitionRepository;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.*;
import java.nio.file.*;
import java.util.Arrays;

@Service
public class BookStorage implements ApplicationRunner {
    private final JdbcTemplate db;
    private final ExhibitionRepository exhibitions;
    private final TransactionTemplate transaction;

    public BookStorage(JdbcTemplate db, ExhibitionRepository exhibitions, TransactionTemplate transaction) {
        this.db = db;
        this.exhibitions = exhibitions;
        this.transaction = transaction;
    }

    @Override
    public void run(ApplicationArguments args) {
        db.execute("""
                create table if not exists book_pdf_parts (
                    filename varchar(255) not null,
                    part_number integer not null,
                    content bytea not null,
                    primary key (filename, part_number)
                )
                """);
        importExisting(Path.of("uploads", "exhibitions"));
    }

    public void importExisting(Path directory) {
        if (!Files.isDirectory(directory)) return;
        for (var book : exhibitions.findAll()) {
            String name = book.getPdfPath();
            if (name == null || !name.matches("[a-zA-Z0-9._-]+[.]pdf")) continue;
            Path file = directory.resolve(name);
            if (!Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) continue;
            try {
                transaction.executeWithoutResult(status -> {
                    var locked = exhibitions.lockBook(book.getId()).orElse(null);
                    if (locked == null || !name.equals(locked.getPdfPath())) return;
                    if (db.queryForObject("select exists(select 1 from book_pdf_parts where filename=?)",
                            Boolean.class, name)) return;
                    save(name, file);
                });
            } catch (RuntimeException ex) {
                LoggerFactory.getLogger(BookStorage.class).warn(
                        "Could not back up exhibition {}. Keep the original PDF and check database capacity.",
                        book.getId(), ex);
            }
        }
    }

    // Keep PDF bytes out of the exhibition list and bound memory for large books.
    @Transactional
    public void save(String name, Path file) {
        try (var input = new BufferedInputStream(Files.newInputStream(file))) {
            input.mark(5);
            if (!Arrays.equals(input.readNBytes(5), new byte[]{'%', 'P', 'D', 'F', '-'}))
                throw new IOException("Invalid PDF");
            input.reset();
            int number = 0;
            while (true) {
                byte[] part = input.readNBytes(4 * 1024 * 1024);
                if (part.length == 0) break;
                db.update("insert into book_pdf_parts(filename, part_number, content) values(?,?,?)",
                        name, number++, part);
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public void remove(String name) {
        if (name != null && !name.isBlank())
            db.update("delete from book_pdf_parts where filename=?", name);
    }

    // Restore once per server. Spring can then serve byte ranges from the local copy.
    @Transactional(readOnly = true)
    public synchronized boolean restore(Path file) throws IOException {
        if (Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)) return true;
        Files.createDirectories(file.getParent());
        Path temp = Files.createTempFile(file.getParent(), "book-", ".part");
        try {
            try (var output = Files.newOutputStream(temp)) {
                db.query(connection -> {
                    var statement = connection.prepareStatement(
                            "select content from book_pdf_parts where filename=? order by part_number");
                    statement.setString(1, file.getFileName().toString());
                    statement.setFetchSize(1);
                    return statement;
                }, (RowCallbackHandler) row -> {
                    try { output.write(row.getBytes(1)); }
                    catch (IOException e) { throw new UncheckedIOException(e); }
                });
            }
            if (Files.size(temp) == 0) return false;
            Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE);
            return true;
        } finally {
            Files.deleteIfExists(temp);
        }
    }
}
