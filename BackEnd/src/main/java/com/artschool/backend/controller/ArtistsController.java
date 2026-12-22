package com.artschool.backend.controller;

import com.artschool.backend.service.PhotoStore;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.Artist;
import com.artschool.backend.model.ArtistArtwork;
import com.artschool.backend.repository.ArtistsRepository;

import jakarta.transaction.Transactional;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/Artists")
@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
public class ArtistsController {

    private final ArtistsRepository artistsRepository;

    private final PhotoStore photos;

    public ArtistsController(ArtistsRepository artistsRepository, PhotoStore photos) {
        this.photos = photos;
        this.artistsRepository = artistsRepository;
    }

    @GetMapping
    public List<Artist> getAllArtists() {
        return artistsRepository.findAll();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Artist createArtist(
        @RequestParam String fullName,
        @RequestParam String specialization,
        @RequestParam String bio,
        @RequestParam(value = "profileImage", required = false)
        MultipartFile profileImage
    ) {
        validateArtist(fullName, specialization, bio);

        Artist artist = new Artist();
        artist.setFullName(fullName.trim());
        artist.setSpecialization(specialization.trim());
        artist.setBio(bio.trim());

        if (profileImage != null && !profileImage.isEmpty()) {
            artist.setProfileImage(saveImage(profileImage));
        }

        return artistsRepository.save(artist);
    }

    @PutMapping(
        value = "/{id}",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public Artist updateArtist(
        @PathVariable Integer id,
        @RequestParam String fullName,
        @RequestParam String specialization,
        @RequestParam String bio,
        @RequestParam(required = false, defaultValue = "false")
        boolean removeProfileImage,
        @RequestParam(value = "profileImage", required = false)
        MultipartFile profileImage
    ) {
        Artist artist = findArtist(id);
        validateArtist(fullName, specialization, bio);

        artist.setFullName(fullName.trim());
        artist.setSpecialization(specialization.trim());
        artist.setBio(bio.trim());

        if (removeProfileImage) {
            artist.setProfileImage(null);
        }

        if (profileImage != null && !profileImage.isEmpty()) {
            artist.setProfileImage(saveImage(profileImage));
        }

        return artistsRepository.save(artist);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> deleteArtist(@PathVariable Integer id) {
        Artist artist = findArtist(id);
        artistsRepository.delete(artist);
        return ResponseEntity.noContent().build();
    }

    @PostMapping(
        value = "/{artistId}/artworks",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public ArtistArtwork createArtwork(
        @PathVariable Integer artistId,
        @RequestParam String artName,
        @RequestParam String description,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate artDate,
        @RequestParam(value = "artImage", required = false)
        MultipartFile artImage
    ) {
        Artist artist = findArtist(artistId);
        validateArtwork(artName, description, artDate);

        ArtistArtwork artwork = new ArtistArtwork();
        artwork.setArtName(artName.trim());
        artwork.setDescription(description.trim());
        artwork.setArtDate(artDate);

        if (artImage != null && !artImage.isEmpty()) {
            artwork.setArtImage(saveImage(artImage));
        }

        artist.addArtwork(artwork);
        artistsRepository.saveAndFlush(artist);

        return artwork;
    }

    @PutMapping(
        value = "/{artistId}/artworks/{artworkId}",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public ArtistArtwork updateArtwork(
        @PathVariable Integer artistId,
        @PathVariable Integer artworkId,
        @RequestParam String artName,
        @RequestParam String description,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate artDate,
        @RequestParam(required = false, defaultValue = "false")
        boolean removeArtImage,
        @RequestParam(value = "artImage", required = false)
        MultipartFile artImage
    ) {
        Artist artist = findArtist(artistId);
        ArtistArtwork artwork = findArtwork(artist, artworkId);
        validateArtwork(artName, description, artDate);

        artwork.setArtName(artName.trim());
        artwork.setDescription(description.trim());
        artwork.setArtDate(artDate);

        if (removeArtImage) {
            artwork.setArtImage(null);
        }

        if (artImage != null && !artImage.isEmpty()) {
            artwork.setArtImage(saveImage(artImage));
        }

        artistsRepository.saveAndFlush(artist);
        return artwork;
    }

    @DeleteMapping("/{artistId}/artworks/{artworkId}")
    @Transactional
    public ResponseEntity<Void> deleteArtwork(
        @PathVariable Integer artistId,
        @PathVariable Integer artworkId
    ) {
        Artist artist = findArtist(artistId);
        ArtistArtwork artwork = findArtwork(artist, artworkId);

        artist.removeArtwork(artwork);
        artistsRepository.saveAndFlush(artist);

        return ResponseEntity.noContent().build();
    }

    @GetMapping("/images/{filename:.+}")
    public ResponseEntity<byte[]> getImage(@PathVariable String filename) {
        return photos.read("Artists", filename);
    }

    private Artist findArtist(Integer id) {
        return artistsRepository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Artist not found"
            ));
    }

    private ArtistArtwork findArtwork(
        Artist artist,
        Integer artworkId
    ) {
        return artist.getArtworks().stream()
            .filter(artwork -> artwork.getId().equals(artworkId))
            .findFirst()
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND,
                "Artwork not found"
            ));
    }

    private void validateArtist(
        String fullName,
        String specialization,
        String bio
    ) {
        if (fullName == null || fullName.isBlank() ||
            specialization == null || specialization.isBlank() ||
            bio == null || bio.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Name, specialization and bio are required"
            );
        }

        if (fullName.length() > 255 ||
            specialization.length() > 255 ||
            bio.length() > 255) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Artist text must be 255 characters or fewer"
            );
        }
    }

    private void validateArtwork(
        String artName,
        String description,
        LocalDate artDate
    ) {
        if (artName == null || artName.isBlank() ||
            description == null || description.isBlank() ||
            artDate == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Artwork name, description and date are required"
            );
        }

        if (artName.length() > 255 ||
            description.length() > 255) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Artwork text must be 255 characters or fewer"
            );
        }
    }

    private String saveImage(MultipartFile file) {
        return photos.save("Artists", file);
    }
}
