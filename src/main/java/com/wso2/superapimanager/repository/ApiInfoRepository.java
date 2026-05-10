package com.wso2.superapimanager.repository;

import com.wso2.superapimanager.model.ApiInfo;
import com.wso2.superapimanager.model.Environment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface ApiInfoRepository extends JpaRepository<ApiInfo, Long>, JpaSpecificationExecutor<ApiInfo> {

    List<ApiInfo> findByEnvironment(Environment environment);

    Optional<ApiInfo> findByApimIdAndEnvironment(String apimId, Environment environment);

    void deleteByEnvironment(Environment environment);

    // Filter helpers
    @Query("SELECT DISTINCT d.gatewayName FROM GatewayDeployment d WHERE d.apiInfo.environment = :env ORDER BY d.gatewayName")
    List<String> findDistinctGatewayNames(@Param("env") Environment env);

    @Query("SELECT DISTINCT a.lifeCycleStatus FROM ApiInfo a WHERE a.environment = :env AND a.lifeCycleStatus IS NOT NULL ORDER BY a.lifeCycleStatus")
    List<String> findDistinctLifecycleStatuses(@Param("env") Environment env);

    // Dashboard queries
    @Query("SELECT d.gatewayName, COUNT(a) FROM ApiInfo a JOIN a.deployments d WHERE a.environment = :env GROUP BY d.gatewayName ORDER BY COUNT(a) DESC")
    List<Object[]> countApisByGateway(@Param("env") Environment env);

    @Query("SELECT a.lifeCycleStatus, COUNT(a) FROM ApiInfo a WHERE a.environment = :env GROUP BY a.lifeCycleStatus")
    List<Object[]> countApisByLifecycleStatus(@Param("env") Environment env);

    @Query("SELECT a.name, COUNT(a) FROM ApiInfo a WHERE a.environment = :env GROUP BY a.name ORDER BY COUNT(a) DESC")
    List<Object[]> countVersionsByApiName(@Param("env") Environment env);

    @Query("SELECT a.productionEndpoint, COUNT(a) FROM ApiInfo a WHERE a.environment = :env AND a.productionEndpoint IS NOT NULL AND a.productionEndpoint != '' GROUP BY a.productionEndpoint HAVING COUNT(a) > 1 ORDER BY COUNT(a) DESC")
    List<Object[]> findSharedEndpoints(@Param("env") Environment env);

    @Query("SELECT a FROM ApiInfo a WHERE a.environment = :env AND a.productionEndpoint = :endpoint")
    List<ApiInfo> findByEnvironmentAndProductionEndpoint(@Param("env") Environment env, @Param("endpoint") String endpoint);

    // Dashboard — APIs deployed across more than one gateway label (gatewayName)
    @Query("""
        SELECT a FROM ApiInfo a WHERE a.environment = :env
        AND a.id IN (
            SELECT d.apiInfo.id FROM GatewayDeployment d
            WHERE d.apiInfo.environment = :env
            AND d.gatewayName IS NOT NULL AND d.gatewayName != ''
            GROUP BY d.apiInfo.id
            HAVING COUNT(DISTINCT d.gatewayName) > 1
        )
        ORDER BY a.name, a.version
        """)
    List<ApiInfo> findApisDeployedInMultipleGateways(@Param("env") Environment env);

    // Reports — APIs where the same name has more than N versions
    @Query("""
        SELECT a FROM ApiInfo a WHERE a.environment = :env
        AND a.name IN (
            SELECT a2.name FROM ApiInfo a2 WHERE a2.environment = :env
            GROUP BY a2.name
            HAVING COUNT(a2.id) > :minVersions
        )
        ORDER BY a.name, a.version
        """)
    List<ApiInfo> findApisWithMoreThanNVersions(@Param("env") Environment env, @Param("minVersions") int minVersions);
}
