package com.icc.gateway.repository;

import com.icc.gateway.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    Optional<User> findByEmployeeCode(String employeeCode);

    @Query(value = "SELECT e.*, ur.role_name as role FROM icc_core.employees e " +
            "LEFT JOIN icc_core.user_roles ur ON e.employee_id = ur.employee_id " +
            "WHERE e.email = ?1 AND e.status = 'active' LIMIT 1", nativeQuery = true)
    Optional<User> findByEmailWithRole(String email);
}
