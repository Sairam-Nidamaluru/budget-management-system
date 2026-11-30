from getpass import getpass

from app import create_app
from app.extensions import db
from app.models import User
from app.services.auth_service import hash_password


def create_user(role):
    print(f"\n--- Create {role} Account ---")

    full_name = input("Enter full name: ").strip()
    email = input("Enter email: ").strip().lower()

    if not full_name or not email or "@" not in email:
        print("Invalid name or email. Skipping this account.")
        return

    existing_user = User.query.filter_by(email=email).first()

    if existing_user:
        print("An account with this email already exists.")
        return

    password = getpass("Enter password (minimum 8 characters): ")
    confirm_password = getpass("Confirm password: ")

    if len(password) < 8:
        print("Password must contain at least 8 characters.")
        return

    if password != confirm_password:
        print("Passwords do not match.")
        return

    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(password),
        role=role,
        is_active=True
    )

    try:
        db.session.add(user)
        db.session.commit()
        print(f"{role} account created successfully!")

    except Exception:
        db.session.rollback()
        print("Could not create the account. Check the backend error.")


app = create_app()

with app.app_context():
    create_user("Manager")
    create_user("Executive")