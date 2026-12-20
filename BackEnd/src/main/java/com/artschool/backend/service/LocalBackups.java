package com.artschool.backend.service;

import java.io.*;
import java.net.URI;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.TimeUnit;
import java.util.zip.*;
import org.slf4j.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
@ConditionalOnProperty(name="artschool.backups.enabled", havingValue="true")
public class LocalBackups {
    private static final Logger log = LoggerFactory.getLogger(LocalBackups.class);
    private final Path folder;
    private final URI database;
    private final String username;
    private final String password;
    private final String executable;

    public LocalBackups(@Value("${spring.datasource.url}") String url,
                        @Value("${spring.datasource.username}") String username,
                        @Value("${spring.datasource.password}") String password,
                        @Value("${artschool.backups.folder:${user.home}/ArtSchoolBackups}") String folder,
                        @Value("${artschool.backups.pg-dump:}") String executable) {
        this.folder = Path.of(folder).toAbsolutePath().normalize();
        this.database = URI.create(url.substring("jdbc:".length()));
        this.username = username;
        this.password = password;
        this.executable = executable;
    }

    private String pgDump() throws IOException {
        if (!executable.isBlank()) return executable;
        var install = Path.of("C:/Program Files/PostgreSQL");
        if (Files.isDirectory(install)) {
            try (var versions = Files.list(install)) {
                return versions.map(path -> path.resolve("bin/pg_dump.exe"))
                        .filter(Files::isRegularFile).max(Comparator.naturalOrder())
                        .map(Path::toString).orElse("pg_dump");
            }
        }
        return "pg_dump";
    }

    @Scheduled(fixedDelay=3600000,initialDelay=60000)
    public void backup() {
        Path target = folder.resolve("studio-" + LocalDate.now() + ".zip");
        if (Files.exists(target)) return;
        try {
            Path uploads = Path.of("uploads").toAbsolutePath().normalize();
            if (folder.startsWith(uploads) || !Files.isDirectory(uploads))
                throw new IOException("Check uploads and backup folders");
            Files.createDirectories(folder);
            Path dump = Files.createTempFile(folder, "studio-", ".dump");
            try {
                var command = new ProcessBuilder(pgDump(), "--no-password", "--format=custom",
                        "--host", database.getHost(), "--port", Integer.toString(database.getPort()<0?5432:database.getPort()),
                        "--username",username,"--dbname",database.getPath().substring(1),"--file",dump.toString());
                command.environment().put("PGPASSWORD", password);
                command.redirectError(ProcessBuilder.Redirect.DISCARD);
                var process = command.start();
                try {
                    if (!process.waitFor(15,TimeUnit.MINUTES) || process.exitValue()!=0 || Files.size(dump)==0)
                        throw new IOException("Database export failed");
                } finally {
                    if (process.isAlive()) process.destroyForcibly();
                }
                archive(folder, target, dump, uploads);
                log.info("Local daily database and upload backup completed");
            } finally { Files.deleteIfExists(dump); }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.warn("Local backup failed. Check pg_dump, permissions and disk space. {}",e.getMessage());
        }
    }

    static void archive(Path folder, Path target, Path dump, Path uploads) throws IOException {
        Path temp = Files.createTempFile(folder, "studio-", ".partial");
        try {
            try (var zip = new ZipOutputStream(Files.newOutputStream(temp)); var files = Files.walk(uploads)) {
                zip.setLevel(0);
                zip.putNextEntry(new ZipEntry("database.dump"));
                Files.copy(dump,zip);
                zip.closeEntry();
                for (Path file : (Iterable<Path>) files::iterator) {
                    if (!Files.isRegularFile(file,LinkOption.NOFOLLOW_LINKS)) continue;
                    zip.putNextEntry(new ZipEntry("uploads/"+uploads.relativize(file).toString().replace(File.separatorChar,'/')));
                    Files.copy(file,zip);
                    zip.closeEntry();
                }
            }
            Files.move(temp,target);
        } finally { Files.deleteIfExists(temp); }
    }
}