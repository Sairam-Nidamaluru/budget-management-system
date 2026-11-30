
from datetime import datetime, timezone

from app.extensions import db


# ==========================================
# 1. USER MODEL
# ==========================================

class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)

    role = db.Column(db.String(20), nullable=False, default="Manager")
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    expenses = db.relationship("Expense", back_populates="created_by_user")
    budget_versions = db.relationship(
        "BudgetVersion",
        back_populates="created_by_user"
    )

    __table_args__ = (
        db.CheckConstraint(
            "role IN ('Manager', 'Executive')",
            name="check_user_role"
        ),
    )


# ==========================================
# 2. DEPARTMENT MODEL
# ==========================================

class Department(db.Model):
    __tablename__ = "departments"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    code = db.Column(db.String(30), unique=True, nullable=False)
    manager_name = db.Column(db.String(120), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    budgets = db.relationship("Budget", back_populates="department")
    expenses = db.relationship("Expense", back_populates="department")


# ==========================================
# 3. BUDGET CATEGORY MODEL
# ==========================================

class BudgetCategory(db.Model):
    __tablename__ = "budget_categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    budget_items = db.relationship(
        "BudgetItem",
        back_populates="category"
    )

    expenses = db.relationship("Expense", back_populates="category")


# ==========================================
# 4. BUDGET MODEL
# ==========================================

class Budget(db.Model):
    __tablename__ = "budgets"

    id = db.Column(db.Integer, primary_key=True)

    department_id = db.Column(
        db.Integer,
        db.ForeignKey("departments.id"),
        nullable=False
    )

    financial_year = db.Column(db.String(9), nullable=False)

    status = db.Column(
        db.String(20),
        nullable=False,
        default="Draft"
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )

    department = db.relationship("Department", back_populates="budgets")

    versions = db.relationship(
        "BudgetVersion",
        back_populates="budget",
        cascade="all, delete-orphan",
        order_by="BudgetVersion.version_number"
    )

    __table_args__ = (
        db.UniqueConstraint(
            "department_id",
            "financial_year",
            name="unique_department_financial_year"
        ),
        db.CheckConstraint(
            "status IN ('Draft', 'Submitted', 'Approved', 'Rejected')",
            name="check_budget_status"
        ),
    )


# ==========================================
# 5. BUDGET VERSION MODEL
# ==========================================

class BudgetVersion(db.Model):
    __tablename__ = "budget_versions"

    id = db.Column(db.Integer, primary_key=True)

    budget_id = db.Column(
        db.Integer,
        db.ForeignKey("budgets.id", ondelete="CASCADE"),
        nullable=False
    )

    version_number = db.Column(db.Integer, nullable=False)

    version_type = db.Column(
        db.String(20),
        nullable=False
    )

    total_budget = db.Column(
        db.Numeric(14, 2),
        nullable=False,
        default=0
    )

    previous_budget = db.Column(
        db.Numeric(14, 2),
        nullable=False,
        default=0
    )

    change_amount = db.Column(
        db.Numeric(14, 2),
        nullable=False,
        default=0
    )

    status = db.Column(
        db.String(20),
        nullable=False,
        default="Draft"
    )

    # Last completed quarter: Q1, Q2, Q3 or Q4.
    # None means no quarter has been completed yet.
    completed_quarter = db.Column(db.String(2), nullable=True)

    revision_reason = db.Column(db.Text, nullable=True)

    created_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    budget = db.relationship("Budget", back_populates="versions")

    created_by_user = db.relationship(
        "User",
        back_populates="budget_versions"
    )

    items = db.relationship(
        "BudgetItem",
        back_populates="budget_version",
        cascade="all, delete-orphan"
    )

    __table_args__ = (
        db.UniqueConstraint(
            "budget_id",
            "version_number",
            name="unique_budget_version"
        ),
        db.CheckConstraint(
            "version_number BETWEEN 1 AND 4",
            name="check_budget_version_number"
        ),
        db.CheckConstraint(
            "version_type IN ('Original', 'Revision')",
            name="check_budget_version_type"
        ),
        db.CheckConstraint(
            "completed_quarter IS NULL OR completed_quarter IN ('Q1', 'Q2', 'Q3', 'Q4')",
            name="check_completed_quarter"
        ),
        db.CheckConstraint(
            "status IN ('Draft', 'Submitted', 'Approved', 'Rejected')",
            name="check_version_status"
        ),
    )


# ==========================================
# 6. BUDGET ITEM MODEL
# ==========================================

class BudgetItem(db.Model):
    __tablename__ = "budget_items"

    id = db.Column(db.Integer, primary_key=True)

    version_id = db.Column(
        db.Integer,
        db.ForeignKey("budget_versions.id", ondelete="CASCADE"),
        nullable=False
    )

    category_id = db.Column(
        db.Integer,
        db.ForeignKey("budget_categories.id"),
        nullable=False
    )

    q1_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    q2_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    q3_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)
    q4_amount = db.Column(db.Numeric(14, 2), nullable=False, default=0)

    budget_version = db.relationship(
        "BudgetVersion",
        back_populates="items"
    )

    category = db.relationship(
        "BudgetCategory",
        back_populates="budget_items"
    )

    __table_args__ = (
        db.UniqueConstraint(
            "version_id",
            "category_id",
            name="unique_category_per_budget_version"
        ),
        db.CheckConstraint(
            "q1_amount >= 0 AND q2_amount >= 0 AND "
            "q3_amount >= 0 AND q4_amount >= 0",
            name="check_nonnegative_quarter_amounts"
        ),
    )


# ==========================================
# 7. EXPENSE MODEL
# ==========================================

class Expense(db.Model):
    __tablename__ = "expenses"

    id = db.Column(db.Integer, primary_key=True)

    department_id = db.Column(
        db.Integer,
        db.ForeignKey("departments.id"),
        nullable=False
    )

    category_id = db.Column(
        db.Integer,
        db.ForeignKey("budget_categories.id"),
        nullable=False
    )

    description = db.Column(db.Text, nullable=False)
    amount = db.Column(db.Numeric(14, 2), nullable=False)

    quarter = db.Column(db.String(2), nullable=False)
    expense_date = db.Column(db.Date, nullable=False)

    vendor = db.Column(db.String(150), nullable=True)

    status = db.Column(
        db.String(20),
        nullable=False,
        default="Pending"
    )

    created_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc)
    )

    department = db.relationship("Department", back_populates="expenses")
    category = db.relationship("BudgetCategory", back_populates="expenses")

    created_by_user = db.relationship(
        "User",
        back_populates="expenses"
    )

    __table_args__ = (
        db.CheckConstraint(
            "amount > 0",
            name="check_expense_amount"
        ),
        db.CheckConstraint(
            "quarter IN ('Q1', 'Q2', 'Q3', 'Q4')",
            name="check_expense_quarter"
        ),
        db.CheckConstraint(
            "status IN ('Pending', 'Approved', 'Rejected')",
            name="check_expense_status"
        ),
    )
