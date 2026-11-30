
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt, get_jwt_identity

from app.extensions import db
from app.models import Expense, Department, BudgetCategory


expense_bp = Blueprint(
    "expenses",
    __name__,
    url_prefix="/api/expenses"
)


def get_quarter(expense_date):
    month = expense_date.month

    if 4 <= month <= 6:
        return "Q1"
    elif 7 <= month <= 9:
        return "Q2"
    elif 10 <= month <= 12:
        return "Q3"
    else:
        return "Q4"


def serialize_expense(expense):
    return {
        "id": expense.id,
        "department_id": expense.department_id,
        "department_name": expense.department.name,
        "category_id": expense.category_id,
        "category_name": expense.category.name,
        "description": expense.description,
        "amount": float(expense.amount),
        "quarter": expense.quarter,
        "expense_date": expense.expense_date.isoformat(),
        "vendor": expense.vendor,
        "status": expense.status,
        "created_by": expense.created_by,
        "created_at": (
            expense.created_at.isoformat()
            if expense.created_at else None
        )
    }


@expense_bp.route("/", methods=["GET"])
@jwt_required()
def get_expenses():
    query = Expense.query

    department_id = request.args.get("department_id", type=int)
    quarter = request.args.get("quarter")
    status = request.args.get("status")

    if department_id:
        query = query.filter_by(department_id=department_id)

    if quarter:
        if quarter not in ["Q1", "Q2", "Q3", "Q4"]:
            return jsonify({
                "success": False,
                "message": "Invalid quarter."
            }), 400

        query = query.filter_by(quarter=quarter)

    if status:
        if status not in ["Pending", "Approved", "Rejected"]:
            return jsonify({
                "success": False,
                "message": "Invalid expense status."
            }), 400

        query = query.filter_by(status=status)

    expenses = query.order_by(Expense.expense_date.desc()).all()

    return jsonify({
        "success": True,
        "count": len(expenses),
        "expenses": [
            serialize_expense(expense)
            for expense in expenses
        ]
    }), 200


@expense_bp.route("/<int:expense_id>", methods=["GET"])
@jwt_required()
def get_expense(expense_id):
    expense = db.session.get(Expense, expense_id)

    if not expense:
        return jsonify({
            "success": False,
            "message": "Expense not found."
        }), 404

    return jsonify({
        "success": True,
        "expense": serialize_expense(expense)
    }), 200


@expense_bp.route("/", methods=["POST"])
@jwt_required()
def create_expense():
    claims = get_jwt()

    if claims.get("role") != "Manager":
        return jsonify({
            "success": False,
            "message": "Only Managers can create expenses."
        }), 403

    data = request.get_json(silent=True) or {}

    required_fields = [
        "department_id",
        "category_id",
        "description",
        "amount",
        "quarter",
        "expense_date"
    ]

    for field in required_fields:
        if data.get(field) is None or data.get(field) == "":
            return jsonify({
                "success": False,
                "message": f"{field} is required."
            }), 400

    try:
        department_id = int(data["department_id"])
        category_id = int(data["category_id"])
        amount = Decimal(str(data["amount"]))
        expense_date = date.fromisoformat(data["expense_date"])

        if not amount.is_finite() or amount <= 0:
            raise ValueError("Amount must be greater than zero.")

        if not isinstance(data["description"], str):
            raise ValueError("Description must be text.")

        quarter = data["quarter"]

        if quarter not in ["Q1", "Q2", "Q3", "Q4"]:
            raise ValueError("Invalid quarter.")

        if get_quarter(expense_date) != quarter:
            raise ValueError(
                "Expense quarter does not match the expense date."
            )

    except (ValueError, TypeError, InvalidOperation):
        return jsonify({
            "success": False,
            "message": "Invalid expense details. Check the amount, date, and quarter."
        }), 400

    department = db.session.get(Department, department_id)
    category = db.session.get(BudgetCategory, category_id)

    if not department or not department.is_active:
        return jsonify({
            "success": False,
            "message": "Department not found or inactive."
        }), 404

    if not category or not category.is_active:
        return jsonify({
            "success": False,
            "message": "Category not found or inactive."
        }), 404

    expense = Expense(
        department_id=department_id,
        category_id=category_id,
        description=data["description"].strip(),
        amount=amount,
        quarter=quarter,
        expense_date=expense_date,
        vendor=data.get("vendor"),
        status="Pending",
        created_by=int(get_jwt_identity())
    )

    try:
        db.session.add(expense)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Expense created successfully.",
            "expense": serialize_expense(expense)
        }), 201

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to create expense."
        }), 500


@expense_bp.route("/<int:expense_id>", methods=["PUT"])
@jwt_required()
def update_expense(expense_id):
    claims = get_jwt()

    if claims.get("role") != "Manager":
        return jsonify({
            "success": False,
            "message": "Only Managers can update expenses."
        }), 403

    expense = db.session.get(Expense, expense_id)

    if not expense:
        return jsonify({
            "success": False,
            "message": "Expense not found."
        }), 404

    if expense.status != "Pending":
        return jsonify({
            "success": False,
            "message": "Only pending expenses can be updated."
        }), 400

    data = request.get_json(silent=True) or {}

    try:
        department_id = int(
            data.get("department_id", expense.department_id)
        )
        category_id = int(
            data.get("category_id", expense.category_id)
        )
        amount = Decimal(
            str(data.get("amount", expense.amount))
        )
        expense_date = date.fromisoformat(
            data.get("expense_date", expense.expense_date.isoformat())
        )
        quarter = data.get("quarter", expense.quarter)

        if not amount.is_finite() or amount <= 0:
            raise ValueError("Amount must be greater than zero.")

        if quarter not in ["Q1", "Q2", "Q3", "Q4"]:
            raise ValueError("Invalid quarter.")

        if get_quarter(expense_date) != quarter:
            raise ValueError("Expense quarter does not match its date.")

    except (ValueError, TypeError, InvalidOperation):
        return jsonify({
            "success": False,
            "message": "Invalid expense details."
        }), 400

    department = db.session.get(Department, department_id)
    category = db.session.get(BudgetCategory, category_id)

    if not department or not department.is_active:
        return jsonify({
            "success": False,
            "message": "Department not found or inactive."
        }), 404

    if not category or not category.is_active:
        return jsonify({
            "success": False,
            "message": "Category not found or inactive."
        }), 404

    description = data.get("description", expense.description)

    if not isinstance(description, str) or not description.strip():
        return jsonify({
            "success": False,
            "message": "Description cannot be empty."
        }), 400

    expense.department_id = department_id
    expense.category_id = category_id
    expense.description = description.strip()
    expense.amount = amount
    expense.expense_date = expense_date
    expense.quarter = quarter
    expense.vendor = data.get("vendor", expense.vendor)

    try:
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Expense updated successfully.",
            "expense": serialize_expense(expense)
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to update expense."
        }), 500


@expense_bp.route("/<int:expense_id>", methods=["DELETE"])
@jwt_required()
def delete_expense(expense_id):
    claims = get_jwt()

    if claims.get("role") != "Manager":
        return jsonify({
            "success": False,
            "message": "Only Managers can delete expenses."
        }), 403

    expense = db.session.get(Expense, expense_id)

    if not expense:
        return jsonify({
            "success": False,
            "message": "Expense not found."
        }), 404

    if expense.status != "Pending":
        return jsonify({
            "success": False,
            "message": "Only pending expenses can be deleted."
        }), 400

    try:
        db.session.delete(expense)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Expense deleted successfully."
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to delete expense."
        }), 500

@expense_bp.route("/<int:expense_id>/status", methods=["PATCH"])
@jwt_required()
def update_expense_status(expense_id):
    claims = get_jwt()

    if claims.get("role") != "Executive":
        return jsonify({
            "success": False,
            "message": "Only Executives can approve or reject expenses."
        }), 403

    expense = db.session.get(Expense, expense_id)

    if not expense:
        return jsonify({
            "success": False,
            "message": "Expense not found."
        }), 404

    if expense.status != "Pending":
        return jsonify({
            "success": False,
            "message": "Only pending expenses can be reviewed."
        }), 400

    data = request.get_json(silent=True) or {}
    new_status = data.get("status")

    if new_status not in ["Approved", "Rejected"]:
        return jsonify({
            "success": False,
            "message": "Status must be Approved or Rejected."
        }), 400

    try:
        expense.status = new_status
        db.session.commit()

        return jsonify({
            "success": True,
            "message": f"Expense {new_status.lower()} successfully.",
            "expense": serialize_expense(expense)
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to update expense status."
        }), 500
