package com.wso2.superapimanager.repository;

import com.wso2.superapimanager.model.Environment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface EnvironmentRepository extends JpaRepository<Environment, Long> {

    Optional<Environment> findByActiveTrue();

    @Modifying
    @Query("UPDATE Environment e SET e.active = false")
    void deactivateAll();
}
