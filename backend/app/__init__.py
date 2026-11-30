
import os

from flask import Flask, jsonify
from dotenv import load_dotenv
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.extensions import db, migrate, jwt, cors
from app import models

from app.routes.department_routes import department_bp
from app.routes.category_routes import category_bp
from app.routes.auth_routes import auth_bp
from app.routes.budget_routes import budget_bp
from app.routes.expense_routes import expense_bp
from app.routes.dashboard_routes import dashboard_bp

load_dotenv()


def create_app():
    app = Flask(__name__)

    # Application configuration
    app.config["SECRET_KEY"] = os.getenv("SECRET_KEY")
    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY")
    app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URL")
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    # Initialize database
    db.init_app(app)

    # Initialize migrations
    migrate.init_app(app, db)

    # Initialize JWT authentication
    jwt.init_app(app)

    # Configure CORS for React frontend
    cors.init_app(
        app,
        resources={
            r"/api/*": {
                "origins": [
                    "http://localhost:5173",
                    "http://127.0.0.1:5173",
                    "https://budget-management-system-nu.vercel.app"
                ]
            }
        },
        allow_headers=[
            "Content-Type",
            "Authorization"
        ],
        methods=[
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ],
        supports_credentials=False
    )

    # Register API routes
    app.register_blueprint(
        department_bp,
        url_prefix="/api/departments"
    )

    app.register_blueprint(category_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(budget_bp)
    app.register_blueprint(expense_bp)
    app.register_blueprint(dashboard_bp)

    # Health check API
    @app.get("/api/health")
    def health_check():
        return jsonify({
            "success": True,
            "message": "Budget Management API is running"
        }), 200

    # Database connection check
    @app.get("/api/db-check")
    def database_check():
        try:
            db.session.execute(text("SELECT 1"))

            return jsonify({
                "success": True,
                "message": "PostgreSQL connected successfully"
            }), 200

        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("Database connection failed")

            return jsonify({
                "success": False,
                "message": "Database connection failed. Check backend configuration."
            }), 500

    return app
