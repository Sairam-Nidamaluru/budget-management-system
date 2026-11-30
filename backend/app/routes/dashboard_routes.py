
from datetime import date
from decimal import Decimal

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt

from app.extensions import db
from app.models import Budget, Expense, Department


dashboard_bp = Blueprint(
    "dashboard",
    __name__,
    url_prefix="/api/dashboard"
)


@dashboard_bp.route("/", methods=["GET"])
@jwt_required()
def executive_dashboard():

    claims = get_jwt()

    if claims.get("role") not in ["Executive", "Manager"]:
        return jsonify({
            "success": False,
            "message": "Access denied."
        }), 403

    financial_year = request.args.get("financial_year")

    budgets_query = Budget.query

    if financial_year:
        budgets_query = budgets_query.filter_by(
            financial_year=financial_year
        )

    budgets = budgets_query.all()

    total_budget = Decimal("0.00")

    quarter_totals = {
        "Q1": Decimal("0.00"),
        "Q2": Decimal("0.00"),
        "Q3": Decimal("0.00"),
        "Q4": Decimal("0.00")
    }

    budget_by_department = {}
    budget_details = []

    for budget in budgets:

        versions = sorted(
            budget.versions,
            key=lambda version: version.version_number
        )

        if not versions:
            continue

        latest_version = versions[-1]

        department_total = Decimal("0.00")

        quarter_budget = {
            "Q1": Decimal("0.00"),
            "Q2": Decimal("0.00"),
            "Q3": Decimal("0.00"),
            "Q4": Decimal("0.00")
        }

        for item in latest_version.items:

            amounts = {
                "Q1": Decimal(str(item.q1_amount)),
                "Q2": Decimal(str(item.q2_amount)),
                "Q3": Decimal(str(item.q3_amount)),
                "Q4": Decimal(str(item.q4_amount))
            }

            for quarter, amount in amounts.items():
                quarter_budget[quarter] += amount
                quarter_totals[quarter] += amount
                department_total += amount

        total_budget += department_total

        department_id = budget.department_id

        if department_id not in budget_by_department:
            budget_by_department[department_id] = {
                "department_id": department_id,
                "department_name": budget.department.name,
                "budget": Decimal("0.00"),
                "budget_count": 0
            }

        budget_by_department[department_id]["budget"] += department_total
        budget_by_department[department_id]["budget_count"] += 1

        budget_details.append({
            "budget_id": budget.id,
            "department_id": department_id,
            "department_name": budget.department.name,
            "financial_year": budget.financial_year,
            "latest_version": latest_version.version_number,
            "total_budget": float(department_total),
            "quarterly_budget": {
                quarter: float(amount)
                for quarter, amount in quarter_budget.items()
            }
        })

    expense_query = Expense.query

    if financial_year:
        try:
            start_year_text, end_year_text = financial_year.split("-")

            start_year = int(start_year_text)
            end_year = int(end_year_text)

            if end_year != start_year + 1:
                raise ValueError()

            financial_year_start = date(start_year, 4, 1)
            financial_year_end = date(end_year, 4, 1)

        except (ValueError, TypeError):
            return jsonify({
                "success": False,
                "message": "Invalid financial year. Use YYYY-YYYY format."
            }), 400

        expense_query = expense_query.filter(
            Expense.expense_date >= financial_year_start,
            Expense.expense_date < financial_year_end
        )

    expenses = expense_query.all()

    total_expenses = sum(
        (Decimal(str(expense.amount)) for expense in expenses),
        Decimal("0.00")
    )

    approved_expenses = sum(
        (
            Decimal(str(expense.amount))
            for expense in expenses
            if expense.status == "Approved"
        ),
        Decimal("0.00")
    )

    pending_expenses = sum(
        (
            Decimal(str(expense.amount))
            for expense in expenses
            if expense.status == "Pending"
        ),
        Decimal("0.00")
    )

    remaining_budget = total_budget - approved_expenses

    utilization = (
        (approved_expenses / total_budget) * 100
        if total_budget > 0
        else Decimal("0.00")
    )

    department_expenses = {}

    for expense in expenses:

        department_id = expense.department_id

        if department_id not in department_expenses:
            department_expenses[department_id] = Decimal("0.00")

        department_expenses[department_id] += Decimal(
            str(expense.amount)
        )

    department_expense_summary = []

    for department_id, amount in department_expenses.items():

        department = db.session.get(Department, department_id)

        department_expense_summary.append({
            "department_id": department_id,
            "department_name": (
                department.name if department else "Unknown"
            ),
            "total_expenses": float(amount)
        })

    return jsonify({
        "success": True,
        "financial_year": financial_year or "All",

        "overview": {
            "total_budget": float(total_budget),
            "total_expenses": float(total_expenses),
            "approved_expenses": float(approved_expenses),
            "pending_expenses": float(pending_expenses),
            "remaining_budget": float(remaining_budget),
            "utilization_percentage": round(
                float(utilization), 2
            )
        },

        "quarterly_budget": {
            quarter: float(amount)
            for quarter, amount in quarter_totals.items()
        },

        "department_budgets": [
            {
                **department,
                "budget": float(department["budget"])
            }
            for department in budget_by_department.values()
        ],

        "budget_details": budget_details,

        "department_expenses": department_expense_summary

    }), 200
