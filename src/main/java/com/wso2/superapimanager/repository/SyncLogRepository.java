package com.wso2.superapimanager.repository;

import com.wso2.superapimanager.model.Environment;
import com.wso2.superapimanager.model.SyncLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SyncLogRepository extends JpaRepository<SyncLog, Long> {

    Page<SyncLog> findByEnvironmentOrderByTimestampDesc(Environment environment, Pageable pageable);

    Page<SyncLog> findAllByOrderByTimestampDesc(Pageable pageable);

    @Modifying
    @Query("DELETE FROM SyncLog l WHERE l.environment = :env")
    void deleteByEnvironment(@Param("env") Environment env);
}
