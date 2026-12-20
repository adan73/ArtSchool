package com.artschool.backend.service;

import java.nio.file.*;
import java.util.zip.ZipFile;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import static org.junit.jupiter.api.Assertions.*;

class BackupTests {
    @Test void databaseAndMediaTogether(@TempDir Path folder) throws Exception {
        var uploads = Files.createDirectories(folder.resolve("uploads"));
        Files.writeString(uploads.resolve("art.jpg"),"media");
        var dump = Files.writeString(folder.resolve("test.dump"),"snapshot");
        var target = folder.resolve("test.zip");
        LocalBackups.archive(folder,target,dump,uploads);
        try (var archive = new ZipFile(target.toFile())) {
            assertEquals(2,archive.size());
            assertEquals(8, archive.getEntry("database.dump").getSize());
            assertEquals(5, archive.getEntry("uploads/art.jpg").getSize());
        }
    }
}