package com.icc.gateway.controller;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/employees")
@CrossOrigin(origins = "*")
public class EmployeesController {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @GetMapping
    public Map<String, Object> getAllEmployees() {
        Map<String, Object> response = new HashMap<>();
        
        try {
            String query = """
                SELECT 
                    employee_id as "employeeId",
                    employee_code as "employeeCode",
                    first_name as "firstName",
                    last_name as "lastName",
                    CONCAT(first_name, ' ', last_name) as "fullName",
                    email,
                    department,
                    position,
                    status
                FROM icc_core.employees
                WHERE status = 'active'
                ORDER BY department, last_name, first_name
                """;
            
            List<Map<String, Object>> employees = jdbcTemplate.queryForList(query);
            response.put("employees", employees);
            response.put("total", employees.size());
            
        } catch (Exception e) {
            response.put("employees", new ArrayList<>());
            response.put("total", 0);
            response.put("error", e.getMessage());
        }
        
        return response;
    }

    @GetMapping("/fraud-analysts")
    public Map<String, Object> getFraudAnalysts() {
        Map<String, Object> response = new HashMap<>();
        
        try {
            String query = """
                SELECT 
                    employee_id as "employeeId",
                    employee_code as "employeeCode",
                    first_name as "firstName",
                    last_name as "lastName",
                    CONCAT(first_name, ' ', last_name) as "fullName",
                    email,
                    position,
                    status
                FROM icc_core.employees
                WHERE department = 'Fraud Detection'
                AND status = 'active'
                ORDER BY position DESC, last_name, first_name
                """;
            
            List<Map<String, Object>> analysts = jdbcTemplate.queryForList(query);
            response.put("analysts", analysts);
            response.put("total", analysts.size());
            
        } catch (Exception e) {
            response.put("analysts", new ArrayList<>());
            response.put("total", 0);
            response.put("error", e.getMessage());
        }
        
        return response;
    }

    @GetMapping("/{employeeId}")
    public Map<String, Object> getEmployeeById(@PathVariable String employeeId) {
        Map<String, Object> response = new HashMap<>();
        
        try {
            String query = """
                SELECT 
                    employee_id as "employeeId",
                    employee_code as "employeeCode",
                    first_name as "firstName",
                    last_name as "lastName",
                    CONCAT(first_name, ' ', last_name) as "fullName",
                    email,
                    department,
                    position,
                    manager_id as "managerId",
                    status,
                    created_date as "createdDate"
                FROM icc_core.employees
                WHERE employee_id = ?::uuid
                """;
            
            List<Map<String, Object>> results = jdbcTemplate.queryForList(query, employeeId);
            
            if (!results.isEmpty()) {
                response.put("employee", results.get(0));
            } else {
                response.put("error", "Employee not found");
            }
            
        } catch (Exception e) {
            response.put("error", e.getMessage());
        }
        
        return response;
    }
}
