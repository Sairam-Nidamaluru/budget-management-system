
from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models import Department

department_bp = Blueprint(
    "departments",
    __name__,
    url_prefix="/api/departments"
)


# GET ALL DEPARTMENTS
@department_bp.get("/")
def get_departments():
    departments = Department.query.order_by(Department.id.asc()).all()

    return jsonify({
        "success": True,
        "count": len(departments),
        "departments": [
            {
                "id": department.id,
                "name": department.name,
                "code": department.code,
                "manager_name": department.manager_name,
                "is_active": department.is_active
            }
            for department in departments
        ]
    }), 200


# GET DEPARTMENT BY ID
@department_bp.get("/<int:department_id>")
def get_department(department_id):
    department = db.session.get(Department, department_id)

    if not department:
        return jsonify({
            "success": False,
            "message": "Department not found"
        }), 404

    return jsonify({
        "success": True,
        "department": {
            "id": department.id,
            "name": department.name,
            "code": department.code,
            "manager_name": department.manager_name,
            "is_active": department.is_active
        }
    }), 200


# CREATE DEPARTMENT
@department_bp.post("/")
def create_department():
    data = request.get_json(silent=True) or {}

    name = data.get("name")
    code = data.get("code")

    if not isinstance(name, str) or not name.strip():
        return jsonify({
            "success": False,
            "message": "Department name is required"
        }), 400

    if not isinstance(code, str) or not code.strip():
        return jsonify({
            "success": False,
            "message": "Department code is required"
        }), 400

    manager_name = data.get("manager_name")

    if manager_name is not None and not isinstance(manager_name, str):
        return jsonify({
            "success": False,
            "message": "Manager name must be text"
        }), 400

    department = Department(
        name=name.strip(),
        code=code.strip().upper(),
        manager_name=manager_name.strip() if manager_name else None
    )

    try:
        db.session.add(department)
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Department created successfully",
            "department": {
                "id": department.id,
                "name": department.name,
                "code": department.code,
                "manager_name": department.manager_name,
                "is_active": department.is_active
            }
        }), 201

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Department name or code already exists"
        }), 409


# UPDATE DEPARTMENT
@department_bp.put("/<int:department_id>")
def update_department(department_id):
    department = db.session.get(Department, department_id)

    if not department:
        return jsonify({
            "success": False,
            "message": "Department not found"
        }), 404

    data = request.get_json(silent=True) or {}

    if "name" in data:
        if not isinstance(data["name"], str) or not data["name"].strip():
            return jsonify({
                "success": False,
                "message": "Department name cannot be empty"
            }), 400

        department.name = data["name"].strip()

    if "code" in data:
        if not isinstance(data["code"], str) or not data["code"].strip():
            return jsonify({
                "success": False,
                "message": "Department code cannot be empty"
            }), 400

        department.code = data["code"].strip().upper()

    if "manager_name" in data:
        manager_name = data["manager_name"]

        if manager_name is not None and not isinstance(manager_name, str):
            return jsonify({
                "success": False,
                "message": "Manager name must be text"
            }), 400

        department.manager_name = (
            manager_name.strip() if manager_name else None
        )

    try:
        db.session.commit()

        return jsonify({
            "success": True,
            "message": "Department updated successfully",
            "department": {
                "id": department.id,
                "name": department.name,
                "code": department.code,
                "manager_name": department.manager_name,
                "is_active": department.is_active
            }
        }), 200

    except IntegrityError:
        db.session.rollback()
        return jsonify({
            "success": False,
            "message": "Department name or code already exists"
        }), 409


# ACTIVATE / DEACTIVATE DEPARTMENT
@department_bp.patch("/<int:department_id>/status")
def update_department_status(department_id):
    department = db.session.get(Department, department_id)

    if not department:
        return jsonify({
            "success": False,
            "message": "Department not found"
        }), 404

    data = request.get_json(silent=True) or {}
    is_active = data.get("is_active")

    if not isinstance(is_active, bool):
        return jsonify({
            "success": False,
            "message": "is_active must be true or false"
        }), 400

    department.is_active = is_active
    db.session.commit()

    return jsonify({
        "success": True,
        "message": "Department status updated successfully",
        "department_id": department.id,
        "is_active": department.is_active
    }), 200
