
import traceback
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt

from app.extensions import db
from app.models import (
    Budget,
    BudgetVersion,
    BudgetItem,
    Department,
    BudgetCategory,
)

budget_bp = Blueprint("budgets", __name__, url_prefix="/api/budgets")


# --------------------------------------------------
# SERIALIZATION
# --------------------------------------------------

def serialize_item(item):
    return {
        "id": item.id,
        "category_id": item.category_id,
        "category_name": item.category.name,
        "q1_amount": float(item.q1_amount),
        "q2_amount": float(item.q2_amount),
        "q3_amount": float(item.q3_amount),
        "q4_amount": float(item.q4_amount),
        "total_amount": float(
            item.q1_amount + item.q2_amount
            + item.q3_amount + item.q4_amount
        ),
    }


def serialize_version(version):
    return {
        "id": version.id,
        "version_number": version.version_number,
        "version_type": version.version_type,
        "total_budget": float(version.total_budget),
        "previous_budget": float(version.previous_budget),
        "change_amount": float(version.change_amount),
        "status": version.status,
        "completed_quarter": version.completed_quarter,
        "revision_reason": version.revision_reason,
        "created_by": version.created_by,
        "created_by_name": (
            version.created_by_user.full_name
            if version.created_by_user else None
        ),
        "created_at": version.created_at.isoformat(),
        "items": [
            serialize_item(item) for item in version.items
        ],
    }


def serialize_budget(budget):
    latest_version = budget.versions[-1] if budget.versions else None

    return {
        "id": budget.id,
        "department_id": budget.department_id,
        "department_name": budget.department.name,
        "financial_year": budget.financial_year,
        "status": budget.status,
        "latest_version": (
            latest_version.version_number if latest_version else None
        ),
        "total_budget": (
            float(latest_version.total_budget) if latest_version else 0
        ),
        "created_at": budget.created_at.isoformat(),
    }


# --------------------------------------------------
# CREATE ORIGINAL BUDGET
# --------------------------------------------------

@budget_bp.route("/", methods=["POST"])
@jwt_required()
def create_budget():

    claims = get_jwt()

    if claims.get("role") != "Manager":
        return jsonify({
            "success": False,
            "message": "Only Managers can create budgets."
        }), 403

    data = request.get_json(silent=True) or {}

    department_id = data.get("department_id")
    financial_year = data.get("financial_year")
    items = data.get("items")

    if not department_id or not financial_year or not isinstance(items, list):
        return jsonify({
            "success": False,
            "message": "department_id, financial_year and items are required."
        }), 400

    if not isinstance(financial_year, str) or len(financial_year) != 9:
        return jsonify({
            "success": False,
            "message": "Financial year must use YYYY-YYYY format."
        }), 400

    try:
        start_year, end_year = map(int, financial_year.split("-"))

        if end_year != start_year + 1:
            raise ValueError()

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Invalid financial year. Example: 2026-2027."
        }), 400

    department = db.session.get(Department, department_id)

    if not department or not department.is_active:
        return jsonify({
            "success": False,
            "message": "Department not found or inactive."
        }), 404

    existing_budget = Budget.query.filter_by(
        department_id=department_id,
        financial_year=financial_year
    ).first()

    if existing_budget:
        return jsonify({
            "success": False,
            "message": "A budget already exists for this department and financial year."
        }), 409

    if not items:
        return jsonify({
            "success": False,
            "message": "At least one budget item is required."
        }), 400

    try:
        budget_items = []
        total_budget = Decimal("0.00")
        category_ids = set()

        for item in items:

            if not isinstance(item, dict):
                raise ValueError("Each item must be an object.")

            category_id = item.get("category_id")

            if (
                not isinstance(category_id, int)
                or isinstance(category_id, bool)
                or category_id <= 0
                or category_id in category_ids
            ):
                raise ValueError("Each category must be valid and unique.")

            category_ids.add(category_id)

            category = db.session.get(BudgetCategory, category_id)

            if not category or not category.is_active:
                return jsonify({
                    "success": False,
                    "message": f"Category {category_id} not found or inactive."
                }), 404

            amounts = {}

            for quarter in (
                "q1_amount",
                "q2_amount",
                "q3_amount",
                "q4_amount"
            ):
                amount = Decimal(str(item.get(quarter, 0)))

                if not amount.is_finite() or amount < 0:
                    raise ValueError("Quarter amounts must be non-negative.")

                amounts[quarter] = amount

            total_budget += sum(amounts.values())

            budget_items.append({
                "category_id": category_id,
                **amounts
            })

    except (InvalidOperation, ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Invalid budget amounts or category information."
        }), 400

    try:
        budget = Budget(
            department_id=department_id,
            financial_year=financial_year,
            status="Draft"
        )

        db.session.add(budget)
        db.session.flush()

        version = BudgetVersion(
            budget_id=budget.id,
            version_number=1,
            version_type="Original",
            total_budget=total_budget,
            previous_budget=Decimal("0.00"),
            change_amount=Decimal("0.00"),
            status="Draft",
            completed_quarter=None,
            revision_reason=None,
            created_by=int(get_jwt_identity())
        )

        db.session.add(version)
        db.session.flush()

        for item in budget_items:
            db.session.add(BudgetItem(
                version_id=version.id,
                category_id=item["category_id"],
                q1_amount=item["q1_amount"],
                q2_amount=item["q2_amount"],
                q3_amount=item["q3_amount"],
                q4_amount=item["q4_amount"]
            ))

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Original budget created successfully.",
            "budget": serialize_budget(budget)
        }), 201

    except Exception:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Unable to create budget."
        }), 500


# --------------------------------------------------
# GET ALL BUDGETS
# --------------------------------------------------

@budget_bp.route("/", methods=["GET"])
@jwt_required()
def get_budgets():

    budgets = Budget.query.order_by(
        Budget.created_at.desc()
    ).all()

    return jsonify({
        "success": True,
        "count": len(budgets),
        "budgets": [
            serialize_budget(budget) for budget in budgets
        ]
    }), 200


# --------------------------------------------------
# GET BUDGET DETAILS WITH ALL VERSIONS
# --------------------------------------------------

@budget_bp.route("/<int:budget_id>", methods=["GET"])
@jwt_required()
def get_budget(budget_id):

    budget = db.session.get(Budget, budget_id)

    if not budget:
        return jsonify({
            "success": False,
            "message": "Budget not found."
        }), 404

    return jsonify({
        "success": True,
        "budget": serialize_budget(budget),
        "versions": [
            serialize_version(version)
            for version in budget.versions
        ]
    }), 200


# --------------------------------------------------
# GET A PARTICULAR BUDGET VERSION
# --------------------------------------------------

@budget_bp.route("/<int:budget_id>/versions/<int:version_number>", methods=["GET"])
@jwt_required()
def get_budget_version(budget_id, version_number):

    budget = db.session.get(Budget, budget_id)

    if not budget:
        return jsonify({
            "success": False,
            "message": "Budget not found."
        }), 404

    version = BudgetVersion.query.filter_by(
        budget_id=budget_id,
        version_number=version_number
    ).first()

    if not version:
        return jsonify({
            "success": False,
            "message": "Budget version not found."
        }), 404

    return jsonify({
        "success": True,
        "version": serialize_version(version)
    }), 200


# --------------------------------------------------
# CREATE BUDGET REVISION
# --------------------------------------------------

@budget_bp.route("/<int:budget_id>/revisions", methods=["POST"])
@jwt_required()
def create_budget_revision(budget_id):

    claims = get_jwt()

    if claims.get("role") != "Manager":
        return jsonify({
            "success": False,
            "message": "Only Managers can revise budgets."
        }), 403

    budget_id = request.view_args["budget_id"]
    budget = db.session.get(Budget, budget_id)

    if not budget:
        return jsonify({
            "success": False,
            "message": "Budget not found."
        }), 404

    versions = budget.versions
    latest_version = versions[-1] if versions else None

    if not latest_version:
        return jsonify({
            "success": False,
            "message": "Original budget version not found."
        }), 400

    next_version_number = latest_version.version_number + 1

    if next_version_number > 4:
        return jsonify({
            "success": False,
            "message": "Maximum of three revisions allowed."
        }), 400

    expected_quarters = {
        2: "Q1",
        3: "Q2",
        4: "Q3"
    }

    data = request.get_json(silent=True) or {}

    completed_quarter = data.get("completed_quarter")
    revision_reason = data.get("revision_reason")
    items = data.get("items")

    expected_quarter = expected_quarters[next_version_number]

    if completed_quarter != expected_quarter:
        return jsonify({
            "success": False,
            "message": (
                f"Revision {next_version_number} requires "
                f"{expected_quarter} to be completed."
            )
        }), 400

    if not isinstance(revision_reason, str) or not revision_reason.strip():
        return jsonify({
            "success": False,
            "message": "Revision reason is required."
        }), 400

    if not isinstance(items, list) or not items:
        return jsonify({
            "success": False,
            "message": "Revision items are required."
        }), 400

    previous_items = {
        item.category_id: item
        for item in latest_version.items
    }

    try:
        revised_items = []
        total_budget = Decimal("0.00")
        received_category_ids = set()

        for item in items:

            if not isinstance(item, dict):
                raise ValueError("Invalid budget item.")

            category_id = item.get("category_id")

            if (
                not isinstance(category_id, int)
                or isinstance(category_id, bool)
                or category_id not in previous_items
                or category_id in received_category_ids
            ):
                raise ValueError("Invalid or duplicate category.")

            received_category_ids.add(category_id)

            previous_item = previous_items[category_id]

            category = db.session.get(BudgetCategory, category_id)

            if not category:
                raise ValueError("Budget category not found.")

            amounts = {}

            for quarter in (
                "q1_amount",
                "q2_amount",
                "q3_amount",
                "q4_amount"
            ):
                amount = Decimal(str(item.get(quarter, 0)))

                if not amount.is_finite() or amount < 0:
                    raise ValueError("Quarter amounts must be non-negative.")

                amounts[quarter] = amount

            locked_quarters = {
                "Q1": ["q1_amount"],
                "Q2": ["q1_amount", "q2_amount"],
                "Q3": ["q1_amount", "q2_amount", "q3_amount"]
            }

            for quarter_field in locked_quarters[completed_quarter]:

                old_amount = Decimal(str(
                    getattr(previous_item, quarter_field)
                ))

                if amounts[quarter_field] != old_amount:
                    raise ValueError(
                        f"{quarter_field.upper()} is locked and cannot be changed."
                    )

            total_budget += sum(amounts.values())

            revised_items.append({
                "category_id": category_id,
                **amounts
            })

        if received_category_ids != set(previous_items.keys()):
            raise ValueError(
                "All existing budget categories must be included in the revision."
            )

    except (InvalidOperation, ValueError, TypeError) as error:
        return jsonify({
            "success": False,
            "message": str(error)
        }), 400

    try:
        previous_total = Decimal(str(latest_version.total_budget))

        version = BudgetVersion(
            budget_id=budget.id,
            version_number=next_version_number,
            version_type="Revision",
            total_budget=total_budget,
            previous_budget=previous_total,
            change_amount=total_budget - previous_total,
            status="Draft",
            completed_quarter=completed_quarter,
            revision_reason=revision_reason.strip(),
            created_by=int(get_jwt_identity())
        )

        db.session.add(version)
        db.session.flush()

        for item in revised_items:
            db.session.add(BudgetItem(
                version_id=version.id,
                category_id=item["category_id"],
                q1_amount=item["q1_amount"],
                q2_amount=item["q2_amount"],
                q3_amount=item["q3_amount"],
                q4_amount=item["q4_amount"]
            ))

        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Budget revision created successfully.",
            "version": serialize_version(version)
        }), 201

    except Exception as e:
        db.session.rollback()

        print("\n========== REVISION ERROR ==========")
        traceback.print_exc()
        print("ERROR:", str(e))
        print("====================================\n")

        return jsonify({
            "success": False,
            "message": "Unable to create budget revision.",
            "error": str(e)
        }), 500


# --------------------------------------------------
# UPDATE BUDGET STATUS
# --------------------------------------------------

@budget_bp.route("/<int:budget_id>/status", methods=["PATCH"])
@jwt_required()
def update_budget_status(budget_id):

    claims = get_jwt()
    role = claims.get("role")

    budget = db.session.get(Budget, budget_id)

    if not budget:
        return jsonify({
            "success": False,
            "message": "Budget not found."
        }), 404

    data = request.get_json(silent=True) or {}
    new_status = data.get("status")

    if role == "Manager":

        if new_status != "Submitted":
            return jsonify({
                "success": False,
                "message": "Managers can only submit budgets."
            }), 403

        if budget.status != "Draft":
            return jsonify({
                "success": False,
                "message": "Only Draft budgets can be submitted."
            }), 400

    elif role == "Executive":

        if new_status not in ["Approved", "Rejected"]:
            return jsonify({
                "success": False,
                "message": "Executives can approve or reject budgets."
            }), 400

        if budget.status != "Submitted":
            return jsonify({
                "success": False,
                "message": "Only Submitted budgets can be reviewed."
            }), 400

    else:
        return jsonify({
            "success": False,
            "message": "Access denied."
        }), 403

    budget.status = new_status

    try:
        db.session.commit()

        return jsonify({
            "success": True,
            "message": f"Budget {new_status.lower()} successfully.",
            "budget": serialize_budget(budget)
        }), 200

    except Exception:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to update budget status."
        }), 500
