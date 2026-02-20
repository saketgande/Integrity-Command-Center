package com.icc.compliance.repository;

import com.icc.compliance.entity.Policy;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface PolicyRepository extends JpaRepository<Policy, UUID> {
    
    @Query(value = "SELECT * FROM icc_core.policies WHERE is_active = true", nativeQuery = true)
    List<Policy> findActivePolicies();
}
