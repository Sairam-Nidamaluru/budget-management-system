
from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models import BudgetCategory

category_bp = Blueprint(
    "categories",
    __name__,
    url_prefix="/api/categories"
)


# GET ALL CATEGORIES
@category_bp.get("/")
def get_categories():
    categories = BudgetCategory.query.order_by(
        BudgetCategory.id.asc()
    ).all()

    return jsonify({
        "success": True,
        "count": len(categories),
        "categories": [
            {
                "id": category.id,
                "name": category.name,
                "description": category.description,
                "is_active": category.is_active
            }
            for category in categories
        ]
    }), 200


# GET CATEGORY BY ID
@category_bp.get("/<int:category_id>")
def get_category(category_id):
    category = db.session.get(BudgetCategory, category_id)

    if not category:
        return jsonify({
            "success": False,
            "message": "Category not found"
        }), 404

    return jsonify({
        "success": True,
        "category": {
            "id": category.id,
            "name": category.name,
            "description": category.description,
            "is_active": category.is_active
        }
    }), 200


# CREATE CATEGORY
@category_bp.post("/")
def create_category():
    data = request.get_json(silent=True) or {}

    name = data.get("name")

    if not isinstance(name, str) or not name.strip():
        return jsonify({
            "success": False,
            "message": "Category name is required"
        }), 400

    description = data.get("description")

    if description is not None and not isinstance(description, str):
        return jsonify({
            "success": False,
            "message": "Description must be text"
        }), 400

    category = BudgetCategory(
        name=name.strip(),
        description=description.strip() if description else None
    )

    try:
        db.session.add(category)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Category created successfully",
            "category": {
                "id": category.id,
                "name": category.name,
                "description": category.description,
                "is_active": category.is_active
            }
        }), 201

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Category already exists"
        }), 409


# UPDATE CATEGORY
@category_bp.put("/<int:category_id>")
def update_category(category_id):
    category = db.session.get(BudgetCategory, category_id)

    if not category:
        return jsonify({
            "success": False,
            "message": "Category not found"
        }), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        if not isinstance(data["name"], str) or not data["name"].strip():
            return jsonify({
                "success": False,
                "message": "Category name cannot be empty"
            }), 400

        category.name = data["name"].strip()

    if "description" in data:
        description = data["description"]

        if description is not None and not isinstance(description, str):
            return jsonify({
                "success": False,
                "message": "Description must be text"
            }), 400

        category.description = description.strip() if description else None

    try:
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Category updated successfully",
            "category": {
                "id": category.id,
                "name": category.name,
                "description": category.description,
                "is_active": category.is_active
            }
        }), 200

    except IntegrityError:
        db.session.rollback()

        return jsonify({
            "success": False,
            "message": "Category name already exists"
        }), 409


# ACTIVATE / DEACTIVATE CATEGORY
@category_bp.patch("/<int:category_id>/status")
def update_category_status(category_id):
    category = db.session.get(BudgetCategory, category_id)

    if not category:
        return jsonify({
            "success": False,
            "message": "Category not found"
        }), 404

    data = request.get_json(silent=True) or {}
    is_active = data.get("is_active")

    if not isinstance(is_active, bool):
        return jsonify({
            "success": False,
            "message": "is_active must be true or false"
        }), 400

    category.is_active = is_active
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Category status updated successfully",
        "category_id": category.id,
        "is_active": category.is_active
    }), 200
