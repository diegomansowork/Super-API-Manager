package com.wso2.superapimanager.repository;

import com.wso2.superapimanager.model.TrustedCertificate;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TrustedCertificateRepository extends JpaRepository<TrustedCertificate, Long> {}
