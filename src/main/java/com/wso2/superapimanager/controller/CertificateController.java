package com.wso2.superapimanager.controller;

import com.wso2.superapimanager.model.TrustedCertificate;
import com.wso2.superapimanager.repository.TrustedCertificateRepository;
import com.wso2.superapimanager.service.SslContextFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.security.cert.X509Certificate;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@RestController
@RequestMapping("/api/certificates")
public class CertificateController {

    private final TrustedCertificateRepository certRepo;

    public CertificateController(TrustedCertificateRepository certRepo) {
        this.certRepo = certRepo;
    }

    @GetMapping
    public List<TrustedCertificate> list() {
        return certRepo.findAll();
    }

    @PostMapping
    public TrustedCertificate add(@RequestBody AddCertRequest req) {
        if (req.alias() == null || req.alias().isBlank()) {
            throw new IllegalArgumentException("Alias is required");
        }
        if (req.pemContent() == null || req.pemContent().isBlank()) {
            throw new IllegalArgumentException("PEM content is required");
        }

        TrustedCertificate cert = new TrustedCertificate();
        cert.setAlias(req.alias().trim());
        cert.setPemContent(req.pemContent().trim());

        // Parse to validate and extract metadata
        try {
            X509Certificate x509 = SslContextFactory.parsePem(req.pemContent());
            cert.setSubject(x509.getSubjectX500Principal().getName());
            cert.setIssuer(x509.getIssuerX500Principal().getName());
            cert.setExpiresAt(x509.getNotAfter().toInstant()
                    .atZone(ZoneId.systemDefault()).toLocalDate());
        } catch (Exception e) {
            throw new IllegalArgumentException("Invalid PEM certificate: " + e.getMessage());
        }

        return certRepo.save(cert);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        certRepo.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    public record AddCertRequest(String alias, String pemContent) {}
}
