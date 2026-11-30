from getpass import getpass

from app import create_app
from app.extensions import db
from app.models import User
from app.services.auth_service import hash_password, verify_password

app = create_app()

with app.app_context():

    user = User.query.filter_by(email="sai@gmail.com").first()

    if not user:
        print("Manager account not found.")

    else:
        new_password = getpass("Enter a new private password: ")
        confirm_password = getpass("Confirm password: ")

        if len(new_password) < 8:
            print("Password must be at least 8 characters.")

        elif new_password != confirm_password:
            print("Passwords do not match.")

        else:
            user.password_hash = hash_password(new_password)

            db.session.commit()
            db.session.refresh(user)

            result = verify_password(
                new_password,
                user.password_hash
            )

            print("Password saved successfully.")
            print("Database verification:", result)