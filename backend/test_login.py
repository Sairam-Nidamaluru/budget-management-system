from app import create_app
from app.models import User
from app.services.auth_service import verify_password

app = create_app()

with app.app_context():
    user = User.query.filter_by(
        email="sai@gmail.com"
    ).first()

    if not user:
        print("Manager account not found")
    else:
        print("Email:", user.email)
        print("Role:", user.role)
        print("Active:", user.is_active)

        password = input("Enter Manager password: ")

        result = verify_password(
            password,
            user.password_hash
        )

        print("Password verification:", result)