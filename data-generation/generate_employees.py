"""
Generate employee master data with user roles
"""
from faker import Faker
import uuid
import random
from config import NUM_EMPLOYEES
from db_helper import get_connection, insert_batch
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

fake = Faker()

DEPARTMENTS = ['Finance', 'Procurement', 'Operations', 'IT', 'HR', 'Sales', 'Marketing', 'Legal']
POSITIONS = ['Manager', 'Senior Analyst', 'Analyst', 'Coordinator', 'Director', 'VP']
ROLES = ['buyer', 'approver', 'receiver', 'finance', 'admin']


def generate_employees(num_employees=NUM_EMPLOYEES):
    """Generate employee master data"""
    logger.info(f"Generating {num_employees} employees...")
    
    employees = []
    employee_emails = set()
    
    # Ensure unique emails
    while len(employee_emails) < num_employees:
        employee_emails.add(fake.email())
    
    employee_emails = list(employee_emails)
    
    for i, email in enumerate(employee_emails):
        employee_id = str(uuid.uuid4())
        employee_code = f"EMP{i+2:05d}"  # Start from EMP00002 (EMP00001 is admin)
        
        first_name = fake.first_name()
        last_name = fake.last_name()
        department = random.choice(DEPARTMENTS)
        position = random.choice(POSITIONS)
        
        # 10% chance of having a manager
        manager_id = None  # Will be set later if needed
        
        employee = (
            employee_id,
            employee_code,
            first_name,
            last_name,
            email,
            department,
            position,
            manager_id,
            'active',
            fake.date_time_between(start_date='-3y', end_date='-1y')
        )
        employees.append(employee)
    
    logger.info(f"Generated {len(employees)} employees")
    return employees


def generate_user_roles(employee_ids):
    """Generate user roles for employees (for SoD checks)"""
    logger.info(f"Generating user roles for {len(employee_ids)} employees...")
    
    user_roles = []
    
    for employee_id in employee_ids:
        # Each employee gets 1-2 roles
        num_roles = random.choices([1, 2], weights=[0.8, 0.2])[0]
        
        assigned_roles = random.sample(ROLES, num_roles)
        
        for role in assigned_roles:
            user_role = (
                str(uuid.uuid4()),
                employee_id,
                role,
                random.choice(DEPARTMENTS)
            )
            user_roles.append(user_role)
    
    logger.info(f"Generated {len(user_roles)} user roles")
    return user_roles


def load_employees():
    """Load employees and user roles into database"""
    employees = generate_employees()
    
    conn = get_connection()
    try:
        # Insert employees
        emp_columns = [
            'employee_id', 'employee_code', 'first_name', 'last_name', 
            'email', 'department', 'position', 'manager_id', 'status', 'created_date'
        ]
        
        insert_batch(conn, 'icc_core.employees', emp_columns, employees)
        
        employee_ids = [emp[0] for emp in employees]
        
        # Generate and insert user roles
        user_roles = generate_user_roles(employee_ids)
        
        role_columns = ['user_role_id', 'employee_id', 'role', 'department']
        insert_batch(conn, 'icc_core.user_roles', role_columns, user_roles)
        
        logger.info(f"✅ Loaded {len(employees)} employees and {len(user_roles)} user roles into database")
        
        return employee_ids
        
    finally:
        conn.close()


if __name__ == '__main__':
    employee_ids = load_employees()
    print(f"\n✅ Successfully generated {len(employee_ids)} employees")
